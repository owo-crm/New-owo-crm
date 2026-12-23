import { z } from "zod";

/** Задачи Hub: типы и чистая логика (можно и в браузере, без базы). Решение 073. */
export const TASK_STATUSES = ["todo", "doing", "review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = "normal" | "high";

/** Путь клиента до запуска рекламы: семь шагов шаблона онбординга, по порядку. */
export const STEP_KEYS = ["spotkanie", "oferta", "akceptacja", "dostepy", "materialy", "kampania", "start"] as const;
export type StepKey = (typeof STEP_KEYS)[number];

export type HubTask = {
  id: string;
  clientId: string | null;
  clientName: string | null;
  parentId: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** «2026-12-24» или null (без срока). */
  dueOn: string | null;
  assigneeId: string | null;
  stepKey: StepKey | null;
  sourceThreadId: string | null;
  position: number;
  createdAt: string;
  doneAt: string | null;
  commentCount: number;
};
export type TaskNode = HubTask & { children: HubTask[] };

export type TaskComment = { id: string; authorId: string | null; body: string; createdAt: string };
export type TaskEvent = {
  id: string;
  actorId: string | null;
  kind: "created" | "status" | "assignee" | "due" | "client";
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
};

/** Дата из формы: пусто → null; несуществующие даты (31 февраля) не проходят. */
const dueOn = z.iso.date().nullable();
const title = z.string().trim().min(1, "required").max(200, "tooLong");
const description = z.string().trim().max(5000, "tooLong");

export const newTaskSchema = z.object({
  /** id может задать браузер: строка на экране и запись в базе сразу одна и та же задача. */
  id: z.uuid().optional(),
  title,
  description: description.default(""),
  clientId: z.uuid().nullable().default(null),
  parentId: z.uuid().nullable().default(null),
  assigneeId: z.uuid().nullable().default(null),
  dueOn: dueOn.default(null),
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(["normal", "high"]).default("normal"),
  sourceThreadId: z.uuid().nullable().default(null),
});
export type NewTask = z.input<typeof newTaskSchema>;

export const taskPatchSchema = z
  .object({
    title,
    description,
    clientId: z.uuid().nullable(),
    assigneeId: z.uuid().nullable(),
    dueOn,
    status: z.enum(TASK_STATUSES),
    priority: z.enum(["normal", "high"]),
  })
  .partial()
  .strict()
  .refine((p) => Object.keys(p).length > 0, "empty");
export type TaskPatch = z.infer<typeof taskPatchSchema>;

export const commentSchema = z.string().trim().min(1, "required").max(4000, "tooLong");

// ───────────── Даты: везде календарный день Варшавы «YYYY-MM-DD» ─────────────

export function warsawToday(now: Date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(now);
}

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => new Date(utc(day) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);
/** 1 = понедельник … 7 = воскресенье. */
export const weekday = (day: string) => new Date(utc(day)).getUTCDay() || 7;

/** «4 sty» */
export const shortDay = (day: string) =>
  new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" }).format(utc(day));

export const BUCKETS = ["overdue", "today", "tomorrow", "week", "later", "none"] as const;
export type Bucket = (typeof BUCKETS)[number];

/** Группа по сроку. «week» = до воскресенья этой недели. */
export function bucketOf(due: string | null, today: string): Bucket {
  if (!due) return "none";
  const d = daysBetween(today, due);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  return d <= 7 - weekday(today) ? "week" : "later";
}

export type DueTag =
  | { kind: "overdue"; days: number }
  | { kind: "today" }
  | { kind: "tomorrow" }
  | { kind: "date"; label: string };

/** Короткая подпись срока: в пределах недели день («pt.»), дальше число («4 sty»). */
export function dueTag(due: string | null, today: string): DueTag | null {
  if (!due) return null;
  const d = daysBetween(today, due);
  if (d < 0) return { kind: "overdue", days: -d };
  if (d === 0) return { kind: "today" };
  if (d === 1) return { kind: "tomorrow" };
  const fmt: Intl.DateTimeFormatOptions =
    d < 7
      ? { weekday: "short" }
      : { day: "numeric", month: "short", ...(due.slice(0, 4) !== today.slice(0, 4) && d > 180 ? { year: "numeric" } : {}) };
  return { kind: "date", label: new Intl.DateTimeFormat("pl-PL", { ...fmt, timeZone: "UTC" }).format(utc(due)) };
}

// ───────────── Список ─────────────

/** Ближайший срок: самой задачи или её открытых подзадач. Иначе срочный шаг прятался бы внутри задачи. */
export function nextDue(t: TaskNode): string | null {
  const days = [t, ...t.children].filter((x) => x.status !== "done" && x.dueOn).map((x) => x.dueOn!);
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : null;
}

/** Внутри группы: сначала срочные, потом по сроку, потом более ранние. */
export function compareTasks(a: TaskNode, b: TaskNode) {
  if (a.priority !== b.priority) return a.priority === "high" ? -1 : 1;
  const due = (nextDue(a) ?? "9999").localeCompare(nextDue(b) ?? "9999");
  return due || a.position - b.position || a.createdAt.localeCompare(b.createdAt);
}

/** Плоский список → задачи с подзадачами. Подзадача без родителя в списке не теряется. */
export function nestTasks(tasks: HubTask[]): TaskNode[] {
  const ids = new Set(tasks.map((t) => t.id));
  const children = new Map<string, HubTask[]>();
  for (const t of tasks) {
    if (t.parentId && ids.has(t.parentId)) children.set(t.parentId, [...(children.get(t.parentId) ?? []), t]);
  }
  return tasks
    .filter((t) => !t.parentId || !ids.has(t.parentId))
    .map((t) => ({
      ...t,
      children: (children.get(t.id) ?? []).sort(
        (a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt),
      ),
    }));
}

export type TaskView = "mine" | "all" | "review" | "unassigned" | "done";
export type TaskFilter = {
  view: TaskView;
  /** id клиента, "internal" = без клиента, null = все. */
  client: string | "internal" | null;
  assignee: string | null;
};

const isMine = (t: TaskNode, me: string) =>
  t.assigneeId === me || t.children.some((c) => c.assigneeId === me && c.status !== "done");

export function matchesView(t: TaskNode, view: TaskView, me: string) {
  if (view === "done") return t.status === "done";
  if (t.status === "done") return false;
  if (view === "mine") return isMine(t, me);
  if (view === "review") return t.status === "review";
  if (view === "unassigned") return !t.assigneeId;
  return true;
}

export function matchesFilter(t: TaskNode, f: TaskFilter, me: string) {
  if (!matchesView(t, f.view, me)) return false;
  if (f.client === "internal" ? t.clientId !== null : f.client !== null && t.clientId !== f.client) return false;
  return !f.assignee || isMine(t, f.assignee);
}

/** На доске все четыре статуса сразу, поэтому закрытые задачи проходят по тем же клиенту и человеку. */
export function matchesBoard(t: TaskNode, f: TaskFilter, me: string) {
  const view = f.view === "done" || f.view === "review" ? "all" : f.view;
  return matchesFilter(t.status === "done" ? { ...t, status: "todo" } : t, { ...f, view }, me);
}

/** Открытые задачи по группам срока, пустые группы пропускаются. */
export function groupByDue(tasks: TaskNode[], today: string) {
  const groups = new Map<Bucket, TaskNode[]>(BUCKETS.map((b) => [b, []]));
  for (const t of tasks) groups.get(bucketOf(nextDue(t), today))!.push(t);
  return BUCKETS.map((bucket) => ({ bucket, tasks: groups.get(bucket)!.sort(compareTasks) })).filter(
    (g) => g.tasks.length > 0,
  );
}

// ───────────── Адрес страницы: /zadania?widok=all&klient=…&osoba=…&uklad=board&z=<id> ─────────────

export type TaskLayout = "list" | "board";
export type TaskQuery = TaskFilter & { layout: TaskLayout; open: string | null };
const VIEWS: TaskView[] = ["mine", "all", "review", "unassigned", "done"];

export function parseTaskQuery(q: Record<string, string | string[] | undefined>): TaskQuery {
  const get = (key: string) => (typeof q[key] === "string" ? q[key] : null);
  const id = (value: string | null) => (value && z.uuid().safeParse(value).success ? value : null);
  const client = get("klient");
  return {
    // Ссылка на клиента без вида показывает все его задачи, а не только мои.
    view: VIEWS.find((v) => v === get("widok")) ?? (client ? "all" : "mine"),
    client: client === "internal" ? "internal" : id(client),
    assignee: id(get("osoba")),
    layout: get("uklad") === "board" ? "board" : "list",
    open: id(get("z")),
  };
}

export function taskQueryString(q: TaskQuery) {
  const p = new URLSearchParams();
  if (q.view !== (q.client ? "all" : "mine")) p.set("widok", q.view);
  if (q.client) p.set("klient", q.client);
  if (q.assignee) p.set("osoba", q.assignee);
  if (q.layout === "board") p.set("uklad", "board");
  if (q.open) p.set("z", q.open);
  const s = p.toString();
  return s ? `?${s}` : "";
}
