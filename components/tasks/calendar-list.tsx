"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { groupByDay, type TaskRow } from "@/lib/tasks/logic";
import { TaskItem, type Person } from "./task-item";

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
  if (day === today) return `${t("tasks.dueToday")} · ${base}`;
  return `${WEEKDAYS[date.getUTCDay()]} · ${base}`;
}

/** Календарь агентства — не сетка, а список задач с дедлайнами; фильтр по исполнителю. */
export function CalendarList({
  tasks,
  team,
  today,
  currentUserId,
}: {
  tasks: TaskRow[];
  team: Person[];
  today: string;
  currentUserId: string;
}) {
  const [who, setWho] = useState<"all" | string>("all");
  const [error, setError] = useState("");
  const filtered = who === "all" ? tasks : tasks.filter((x) => x.assigned_to === who);
  const groups = groupByDay(filtered, today);
  const chip = (active: boolean) =>
    cn(
      "h-8 rounded-full border px-3 text-[13px] transition-colors",
      active
        ? "border-accent bg-accent text-accent-ink"
        : "hover:border-ink-faint border-line-strong",
    );
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("tasks.filter")}>
        <button type="button" className={chip(who === "all")} onClick={() => setWho("all")}>
          {t("tasks.everyone")}
        </button>
        {[...team]
          .sort((a, b) => Number(b.id === currentUserId) - Number(a.id === currentUserId))
          .map((p) => (
            <button
              key={p.id}
              type="button"
              className={chip(who === p.id)}
              onClick={() => setWho(p.id)}
            >
              {p.id === currentUserId ? t("tasks.mine") : p.name.split(" ")[0]}
            </button>
          ))}
      </div>
      {error ? (
        <p role="alert" className="text-urgent mb-3 text-[13px]">
          {error}
        </p>
      ) : null}
      {groups.length === 0 ? (
        <p className="text-ink-soft text-[14px]">{t("tasks.empty")}</p>
      ) : (
        groups.map((g) => (
          <section key={g.day} className="mb-5">
            <h2
              className={cn(
                "mb-1 text-[12.5px] font-semibold tracking-wide uppercase",
                g.bucket === "overdue" ? "text-urgent" : "text-ink-soft",
              )}
            >
              {g.bucket === "overdue" ? t("tasks.overdue") : dayTitle(g.day, today)}
              <span className="text-ink-faint ml-2 font-normal tabular-nums">{g.tasks.length}</span>
            </h2>
            <ul className="bg-surface border-line divide-line divide-y rounded-xl border px-4">
              {g.tasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  team={team}
                  today={today}
                  showLead
                  onError={setError}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
