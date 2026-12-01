"use client";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { bucketOf, groupByDay, nestTasks, warsawDay, type TaskRow } from "@/lib/tasks/logic";
import type { TaskComment } from "@/lib/tasks/queries";
import { TaskItem, type Person } from "@/components/tasks/task-item";

const WEEKDAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const MONTHS = [
  "stycznia",
  "lutego",
  "marca",
  "kwietnia",
  "maja",
  "czerwca",
  "lipca",
  "sierpnia",
  "września",
  "października",
  "listopada",
  "grudnia",
];

function dayTitle(day: string, today: string) {
  const date = new Date(`${day}T12:00:00Z`);
  const base = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return day === today
    ? `${t("tasks.dueToday")} · ${base}`
    : `${WEEKDAYS[date.getUTCDay()]} · ${base}`;
}

const sectionH = "mb-2 text-[11px] font-bold tracking-[0.08em] uppercase";

/**
 * Список задач команды. mode="buckets" — «Zadania zespołu» (Zaległe / Dziś / Jutro i później);
 * mode="days" — «Kalendarz»: те же задачи, сгруппированные по дням. Фильтр — по исполнителю.
 */
export function TaskBoard({
  tasks,
  team,
  today,
  comments,
  mode,
}: {
  tasks: TaskRow[];
  team: Person[];
  today: string;
  comments: TaskComment[];
  mode: "buckets" | "days";
}) {
  const [who, setWho] = useState<"all" | "none" | string>("all");
  const [error, setError] = useState("");
  const open = tasks.filter((x) => !x.done_at);
  const filtered = open.filter((x) =>
    who === "all" ? true : who === "none" ? !x.assigned_to : x.assigned_to === who,
  );
  const top = nestTasks(
    filtered
      .filter((x) => !x.parent_id || !filtered.some((p) => p.id === x.parent_id))
      .map((x) => ({ ...x, parent_id: null })),
  );
  const withKids = top.map((x) => ({ ...x, children: tasks.filter((c) => c.parent_id === x.id) }));
  const count = (id: string | null) =>
    open.filter((x) => (id === null ? !x.assigned_to : x.assigned_to === id)).length;

  const pill = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
      active ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-line-strong",
    );

  const list = (items: typeof withKids) => (
    <ul className="grid gap-2">
      {items.map((x) => (
        <div
          key={x.id}
          className="bg-surface border-line rounded-[14px] border px-4 [&_li>div:first-child]:border-0"
        >
          <TaskItem
            task={x}
            team={team}
            today={today}
            comments={comments}
            showLead
            onError={setError}
          />
        </div>
      ))}
    </ul>
  );

  const overdue = withKids.filter((x) => bucketOf(x.due_at, today) === "overdue");
  const todayList = withKids.filter((x) => bucketOf(x.due_at, today) === "today");
  const later = withKids.filter((x) => bucketOf(x.due_at, today) === "later");
  const days = groupByDay(withKids, today);

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t("tasks.filter")}>
        <button type="button" className={pill(who === "all")} onClick={() => setWho("all")}>
          {t("tasks.everyone")} <span className="opacity-60">{open.length}</span>
        </button>
        {team.map((p) => (
          <button
            key={p.id}
            type="button"
            className={pill(who === p.id)}
            onClick={() => setWho(p.id)}
          >
            <Avatar name={p.name} src={p.avatar} size={20} />
            {p.name.split(" ")[0]} <span className="opacity-60">{count(p.id)}</span>
          </button>
        ))}
        <button type="button" className={pill(who === "none")} onClick={() => setWho("none")}>
          {t("cab.unassignedPill")} <span className="opacity-60">{count(null)}</span>
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-urgent mb-3 text-[13px]">
          {error}
        </p>
      ) : null}
      {withKids.length === 0 ? (
        <p className="text-ink-soft text-[14px]">{t("tasks.empty")}</p>
      ) : null}
      {mode === "buckets" ? (
        <>
          {overdue.length ? (
            <section className="mb-6">
              <h2 className={cn(sectionH, "text-urgent")}>
                {t("cab.overdueH")} · {overdue.length}
              </h2>
              {list(overdue)}
            </section>
          ) : null}
          {todayList.length ? (
            <section className="mb-6">
              <h2 className={cn(sectionH, "text-ink-faint")}>
                {t("cab.todayH")} · {todayList.length}
              </h2>
              {list(todayList)}
            </section>
          ) : null}
          {later.length ? (
            <section className="mb-6">
              <h2 className={cn(sectionH, "text-ink-faint")}>
                {t("cab.laterH")} · {later.length}
              </h2>
              {list(later)}
            </section>
          ) : null}
        </>
      ) : (
        days.map((g) => {
          const items = withKids.filter((x) =>
            g.bucket === "overdue"
              ? bucketOf(x.due_at, today) === "overdue"
              : warsawDay(x.due_at) === g.day,
          );
          return (
            <section key={g.day} className="mb-6">
              <h2
                className={cn(sectionH, g.bucket === "overdue" ? "text-urgent" : "text-ink-faint")}
              >
                {g.bucket === "overdue" ? t("cab.overdueH") : dayTitle(g.day, today)} ·{" "}
                {items.length}
              </h2>
              {list(items)}
            </section>
          );
        })
      )}
    </div>
  );
}
