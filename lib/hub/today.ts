import { LIVE, daysSince, type HubClient } from "./clients.ts";
import type { MailBox, ThreadRow } from "./poczta/types.ts";
import { groupByDue, matchesFilter, warsawToday, type TaskFilter, type TaskNode } from "./tasks.ts";

/** «Dziś»: что из задач, почты и клиентов требует действия сегодня. Чистые правила, без базы (решение 081). */
export type Scope = "mine" | "team";
export const TODAY_SCOPE_COOKIE = "hub-today";

/** Столько дней на одном шаге, и клиент считается застрявшим. Число выбрано нами, менять здесь. */
export const STUCK_DAYS = 7;
/** Сколько писем показать на «Dziś», остальные по ссылке в «Poczta». */
export const MAIL_LIMIT = 6;

const taskFilter = (scope: Scope, me: string, view: TaskFilter["view"]): TaskFilter => ({
  view,
  client: null,
  assignee: scope === "mine" ? me : null,
});

/** Просроченные и сегодняшние, вместе с задачами, где срочная только подзадача. */
export function dueTasks(tasks: TaskNode[], scope: Scope, me: string, today: string) {
  const open = tasks.filter((t) => matchesFilter(t, taskFilter(scope, me, "all"), me));
  return groupByDue(open, today).filter((g) => g.bucket === "overdue" || g.bucket === "today");
}

/** Сколько задач закрыто сегодня. */
export const doneToday = (tasks: TaskNode[], scope: Scope, me: string, today: string) =>
  tasks.filter((t) => t.doneAt && warsawToday(new Date(t.doneAt)) === today && matchesFilter(t, taskFilter(scope, me, "done"), me)).length;

export type WaitingMail = { rows: ThreadRow[]; total: number };

/**
 * Письма, которые ждут ответа. «Moje»: взятые мной, а из ничьих мой ящик и общие.
 * Сначала клиенты (кто дольше ждёт, тот выше), потом остальные, новые сверху: свежий запрос не тонет под рассылками.
 */
export function waitingMail(rows: ThreadRow[], boxes: MailBox[], scope: Scope, me: { userId: string; email: string }): WaitingMail {
  const mineBoxes = new Set(boxes.filter((b) => b.kind === "shared" || b.address === me.email).map((b) => b.id));
  const mine = (r: ThreadRow) => (r.assigneeId ? r.assigneeId === me.userId : mineBoxes.has(r.boxId));
  const list = rows
    .filter((r) => r.waiting && (scope === "team" || mine(r)))
    .sort((a, b) => {
      if (!a.clientId !== !b.clientId) return a.clientId ? -1 : 1;
      const older = Date.parse(a.at) - Date.parse(b.at);
      return a.clientId ? older : -older;
    });
  return { rows: list.slice(0, MAIL_LIMIT), total: list.length };
}

/** Клиенты, которые не меньше STUCK_DAYS стоят на одном шаге до запуска рекламы. Клиенты общие, поэтому «Moje» их не сужает. */
export function stuckClients<T extends HubClient>(clients: T[], now: Date) {
  return clients
    .filter((c) => !c.archived && c.stage < LIVE)
    .map((client) => ({ client, days: daysSince(client.stageSince, now) }))
    .filter((x) => x.days >= STUCK_DAYS)
    .sort((a, b) => b.days - a.days || a.client.name.localeCompare(b.client.name, "pl"));
}
