"use client";
import { useTransition } from "react";
import { CalendarClock, Zap } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Picker } from "@/components/ui/picker";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { bucketOf, dueInDays, warsawDay, type TaskRow } from "@/lib/tasks/logic";
import { setTaskAssignee, setTaskDone, setTaskDue } from "@/lib/tasks/actions";
import { CheckCircle } from "./ui";

export type Person = { id: string; name: string };

const NONE = "none";
const DUE_CHOICES = ["0", "1", "3", "7"] as const;

function dueLabel(iso: string, today: string) {
  const day = warsawDay(iso);
  const diff = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
  if (diff === 0) return t("tasks.dueToday");
  if (diff === 1) return t("tasks.dueTomorrow");
  if (diff === -1) return t("tasks.dueYesterday");
  const [, m, d] = day.split("-");
  return `${d}.${m}`;
}

/** Одна задача: галочка, название, исполнитель и срок (оба меняются прямо в строке). */
export function TaskItem({
  task,
  team,
  today,
  showLead,
  onError,
}: {
  task: TaskRow;
  team: Person[];
  today: string;
  showLead?: boolean;
  onError?: (message: string) => void;
}) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.error) onError?.(r.error);
    });
  const overdue = !task.done_at && bucketOf(task.due_at, today) === "overdue";
  const person = team.find((p) => p.id === task.assigned_to);
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5",
        pending && "opacity-60",
      )}
    >
      <CheckCircle
        checked={!!task.done_at}
        label={task.title}
        onChange={(next) => run(() => setTaskDone(task.id, next))}
      />
      <div className="min-w-0 flex-1 basis-48">
        <p
          className={cn(
            "text-[14px] leading-snug break-words",
            task.done_at && "text-ink-faint line-through",
          )}
        >
          {task.title}
          {task.required && !task.done_at ? (
            <span className="text-ink-soft ml-2 rounded-full border px-1.5 py-px align-middle text-[11px]">
              {t("tasks.required")}
            </span>
          ) : null}
          {task.auto_action && !task.done_at ? (
            <span className="text-ink-faint ml-2 inline-flex items-center gap-0.5 align-middle text-[11.5px]">
              <Zap className="size-3" aria-hidden />
              {t(`tasks.auto.${task.auto_action}` as const)}
            </span>
          ) : null}
        </p>
        {showLead ? (
          <a
            href={`/leady/${task.lead_id}`}
            className="text-ink-soft text-[12.5px] hover:underline"
          >
            {task.lead_name}
          </a>
        ) : null}
      </div>
      <Picker
        aria-label={t("tasks.assignee")}
        value={task.assigned_to ?? NONE}
        onChange={(e) =>
          run(() => setTaskAssignee(task.id, e.target.value === NONE ? null : e.target.value))
        }
        disabled={!!task.done_at}
        menuClassName="min-w-48"
        trigger={
          <span className="border-line-strong hover:border-ink-faint bg-surface inline-flex h-8 items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-1 text-[12.5px]">
            {person ? (
              <Avatar name={person.name} size={22} />
            ) : (
              <span className="bg-surface-2 size-[22px] rounded-full" />
            )}
            {person?.name.split(" ")[0] ?? t("tasks.unassigned")}
          </span>
        }
      >
        <option value={NONE}>{t("tasks.unassigned")}</option>
        {team.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Picker>
      <Picker
        aria-label={t("tasks.due")}
        value=""
        onChange={(e) => run(() => setTaskDue(task.id, dueInDays(Number(e.target.value))))}
        disabled={!!task.done_at}
        menuClassName="min-w-40"
        trigger={
          <span
            className={cn(
              "border-line-strong hover:border-ink-faint bg-surface inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px]",
              overdue && "border-urgent text-urgent",
            )}
          >
            <CalendarClock className="size-3.5" aria-hidden />
            {dueLabel(task.due_at, today)}
          </span>
        }
      >
        <option value="" disabled>
          {t("tasks.moveTo")}
        </option>
        {DUE_CHOICES.map((d) => (
          <option key={d} value={d}>
            {t(`tasks.in.${d}` as const)}
          </option>
        ))}
      </Picker>
    </li>
  );
}
