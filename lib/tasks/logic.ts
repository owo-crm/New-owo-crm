/** Чистая логика задач кабинета агентства (без БД) — покрыта юнит-тестами. */
export const TASK_ACTIONS = ["call", "meeting", "message", "note", "order"] as const;
export type TaskAction = (typeof TASK_ACTIONS)[number];

export type TaskRow = {
  id: string;
  lead_id: string;
  lead_name: string;
  title: string;
  due_at: string;
  done_at: string | null;
  assigned_to: string | null;
  assignee_name: string | null;
  stage_key: string | null;
  required: boolean;
  auto_action: TaskAction | null;
  parent_id: string | null;
  comment_count: number;
};

export type Bucket = "overdue" | "today" | "later";

/** Дата (YYYY-MM-DD) момента по времени Варшавы. */
export function warsawDay(iso: string): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date(iso));
}

export function bucketOf(dueIso: string, today: string): Bucket {
  const day = warsawDay(dueIso);
  return day < today ? "overdue" : day === today ? "today" : "later";
}

export type DayGroup = { day: string; bucket: Bucket; tasks: TaskRow[] };

/** Открытые задачи → группы по дням (по возрастанию срока); просроченные идут одной группой первыми. */
export function groupByDay(tasks: TaskRow[], today: string): DayGroup[] {
  const open = tasks.filter((t) => !t.done_at).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const groups: DayGroup[] = [];
  for (const t of open) {
    const bucket = bucketOf(t.due_at, today);
    const day = bucket === "overdue" ? "overdue" : warsawDay(t.due_at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.tasks.push(t);
    else groups.push({ day, bucket, tasks: [t] });
  }
  return groups;
}

/** Обязательные открытые задачи этапа блокируют обычный переход дальше. */
export function blockingTasks(tasks: TaskRow[], stageKey: string): TaskRow[] {
  return tasks.filter((t) => t.stage_key === stageKey && t.required && !t.done_at);
}

/**
 * Какую открытую задачу закрывает действие. Берём ближайшую по сроку с тем же auto_action.
 * «Не odebrał» (result = no_answer) задачу не закрывает.
 */
export function taskToTick(tasks: TaskRow[], action: TaskAction, result?: string): TaskRow | null {
  if (result === "no_answer") return null;
  return (
    tasks
      .filter((t) => !t.done_at && t.auto_action === action)
      .sort((a, b) => a.due_at.localeCompare(b.due_at))[0] ?? null
  );
}

/** Конкретная дата (YYYY-MM-DD) → 17:00 по Варшаве в формате ISO. */
export function dueOnDate(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, 15, 0, 0));
  // 17:00 Варшавы = 15:00 или 16:00 UTC в зависимости от DST: подбираем по фактическому смещению.
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Warsaw",
      hour: "2-digit",
      hour12: false,
    }).format(probe),
  );
  return new Date(probe.getTime() + (17 - h) * 3600_000).toISOString();
}

/** Срок «через N дней» → 17:00 по Варшаве. */
export function dueInDays(days: number, now: Date = new Date()): string {
  const [y, m, d] = warsawDay(now.toISOString()).split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return dueOnDate(next.toISOString().slice(0, 10));
}

export type TaskNode = TaskRow & { children: TaskRow[] };

/** Плоский список → задачи верхнего уровня с вложенными подзадачами (один уровень). */
export function nestTasks(tasks: TaskRow[]): TaskNode[] {
  const byParent = new Map<string, TaskRow[]>();
  for (const t of tasks)
    if (t.parent_id) byParent.set(t.parent_id, [...(byParent.get(t.parent_id) ?? []), t]);
  return tasks
    .filter((t) => !t.parent_id)
    .map((t) => ({ ...t, children: byParent.get(t.id) ?? [] }));
}
