"use client";
import { useState, useTransition } from "react";
import { ChevronRight, MessageSquare, Trash2, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Picker } from "@/components/ui/picker";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  bucketOf,
  dueInDays,
  dueOnDate,
  warsawDay,
  type TaskNode,
  type TaskRow,
} from "@/lib/tasks/logic";
import {
  addComment,
  addTask,
  deleteComment,
  deleteTask,
  setTaskAssignee,
  setTaskDone,
  setTaskDue,
} from "@/lib/tasks/actions";
import type { TaskComment } from "@/lib/tasks/queries";
import { CheckCircle } from "./ui";

export type Person = { id: string; name: string; avatar?: string | null };

const NONE = "none";
const DUE_CHOICES = ["0", "1", "3", "7"] as const;
const CUSTOM = "custom";

function dueLabel(iso: string, today: string) {
  const day = warsawDay(iso);
  const diff = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
  if (diff === 0) return t("tasks.dueToday");
  if (diff === 1) return t("tasks.dueTomorrow");
  if (diff === -1) return t("tasks.dueYesterday");
  if (diff < -1) return t("tasks.daysAgo", { count: -diff });
  const [, m, d] = day.split("-");
  return `${d}.${m}`;
}

const inputCls =
  "border-line-strong bg-surface h-9 min-w-0 flex-1 rounded-[11px] border px-3 text-[13px] focus:border-accent focus:outline-none";

/**
 * Задача: галочка, название, срок и исполнитель — в строке. Раскрывается вниз: подзадачи
 * (один уровень) и комментарии. Раскрытие по стрелке; счётчики видны и в свёрнутом виде.
 */
export function TaskItem({
  task,
  team,
  today,
  comments = [],
  showLead,
  nested,
  onError,
}: {
  task: TaskNode | (TaskRow & { children?: TaskRow[] });
  team: Person[];
  today: string;
  comments?: TaskComment[];
  showLead?: boolean;
  nested?: boolean;
  onError?: (message: string) => void;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [dueOpen, setDueOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.error) onError?.(r.error);
    });
  const children = task.children ?? [];
  const own = comments.filter((c) => c.task_id === task.id);
  const overdue = !task.done_at && bucketOf(task.due_at, today) === "overdue";
  const isToday = !task.done_at && bucketOf(task.due_at, today) === "today";
  const person = team.find((p) => p.id === task.assigned_to);
  const doneKids = children.filter((c) => c.done_at).length;
  const hasDetails = !nested;

  return (
    <li className={cn(pending && "opacity-60")}>
      <div className="border-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-dashed py-2.5">
        <CheckCircle
          checked={!!task.done_at}
          label={task.title}
          onChange={(next) =>
            next && children.some((c) => !c.done_at)
              ? onError?.(t("tasks.openSubtasks"))
              : run(() => setTaskDone(task.id, next))
          }
        />
        <div className="min-w-0 flex-1 basis-52">
          <p
            className={cn(
              "text-[14px] leading-snug font-medium break-words",
              task.done_at && "text-ink-faint line-through",
            )}
          >
            {task.title}
            {task.auto_action && !task.done_at ? (
              <span className="text-ink-faint bg-surface-2 ml-2 inline-flex items-center gap-0.5 rounded-md px-1.5 py-px align-middle text-[11.5px] font-medium">
                <Zap className="size-3" aria-hidden />
                {t(`tasks.auto.${task.auto_action}` as const)}
              </span>
            ) : null}
            {task.required && !task.done_at ? (
              <span className="text-accent ml-2 align-middle text-[11px] font-semibold">
                {t("tasks.required")}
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
        {hasDetails && (children.length > 0 || own.length > 0) && !open ? (
          <span className="text-ink-faint flex items-center gap-2 text-[12px]">
            {children.length > 0
              ? t("tasks.subtaskCount", { done: doneKids, total: children.length })
              : null}
            {own.length > 0 ? (
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="size-3" aria-hidden />
                {own.length}
              </span>
            ) : null}
          </span>
        ) : null}
        <Picker
          aria-label={t("tasks.due")}
          value=""
          onChange={(e) =>
            e.target.value === CUSTOM
              ? setDueOpen(true)
              : run(() => setTaskDue(task.id, dueInDays(Number(e.target.value))))
          }
          disabled={!!task.done_at}
          menuClassName="min-w-40"
          trigger={
            <span
              className={cn(
                "bg-surface-2 text-ink-soft inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-medium whitespace-nowrap",
                overdue && "bg-urgent/10 text-urgent font-semibold",
                isToday && "bg-accent/10 text-accent font-semibold",
                task.done_at && "opacity-50",
              )}
            >
              {dueLabel(task.due_at, today)}
            </span>
          }
        >
          <option value="" disabled>
            {t("tasks.moveTo")}
          </option>
          <option value={CUSTOM}>{t("tasks.customDue")}</option>
          {DUE_CHOICES.map((d) => (
            <option key={d} value={d}>
              {t(`tasks.in.${d}` as const)}
            </option>
          ))}
        </Picker>
        <Picker
          aria-label={t("tasks.assignee")}
          value={task.assigned_to ?? NONE}
          onChange={(e) =>
            run(() => setTaskAssignee(task.id, e.target.value === NONE ? null : e.target.value))
          }
          disabled={!!task.done_at}
          menuClassName="min-w-48"
          trigger={
            <span
              className={cn(
                "border-line bg-surface hover:border-accent inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-[3px] text-[12px] font-semibold whitespace-nowrap",
                !person && "text-ink-faint border-dashed font-medium",
              )}
            >
              {person ? (
                <Avatar name={person.name} src={person.avatar} size={22} />
              ) : (
                <span className="border-line-strong size-[22px] rounded-full border-[1.5px] border-dashed" />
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
        {hasDetails ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? t("tasks.collapse") : t("tasks.expand")}
            onClick={() => setOpen((v) => !v)}
            className="text-ink-faint hover:text-ink hover:bg-surface-2 grid size-7 place-items-center rounded-lg"
          >
            <ChevronRight
              className={cn("size-4 transition-transform", open && "rotate-90")}
              aria-hidden
            />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={confirmDelete ? t("tasks.deleteConfirm") : t("tasks.deleteTask")}
          title={confirmDelete ? t("tasks.deleteConfirm") : t("tasks.deleteTask")}
          onClick={() => {
            if (!confirmDelete) {
              setConfirmDelete(true);
              setTimeout(() => setConfirmDelete(false), 4000);
            } else run(() => deleteTask(task.id));
          }}
          className={cn(
            "grid h-7 place-items-center rounded-lg px-1.5 text-[12px]",
            confirmDelete
              ? "bg-urgent text-white"
              : "text-ink-faint hover:text-urgent hover:bg-surface-2",
          )}
        >
          {confirmDelete ? t("tasks.deleteConfirm") : <Trash2 className="size-3.5" aria-hidden />}
        </button>
      </div>

      {dueOpen ? (
        <DueDialog
          onClose={() => setDueOpen(false)}
          onPick={(iso) => {
            setDueOpen(false);
            run(() => setTaskDue(task.id, iso));
          }}
          today={today}
        />
      ) : null}

      {open && hasDetails ? (
        <div className="border-line ml-3 grid gap-3 border-l-2 py-3 pl-4" data-task-details>
          <section aria-label={t("tasks.subtasks")}>
            <p className="text-ink-faint mb-1 text-[11px] font-bold tracking-[0.08em] uppercase">
              {t("tasks.subtasks")}
            </p>
            {children.length > 0 ? (
              <ul>
                {children.map((c) => (
                  <TaskItem
                    key={c.id}
                    task={c}
                    team={team}
                    today={today}
                    nested
                    onError={onError}
                  />
                ))}
              </ul>
            ) : null}
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const title = String(new FormData(form).get("title") ?? "").trim();
                if (!title) return;
                run(async () => {
                  const r = await addTask({
                    leadId: task.lead_id,
                    title,
                    assignee: task.assigned_to,
                    dueAt: task.due_at,
                    parentId: task.id,
                  });
                  if (!r.error) form.reset();
                  return r;
                });
              }}
            >
              <input
                name="title"
                maxLength={200}
                placeholder={t("tasks.subtaskPlaceholder")}
                aria-label={t("tasks.addSubtask")}
                className={inputCls}
              />
              <button
                type="submit"
                className="border-line-strong hover:bg-surface-2 h-9 rounded-[10px] border px-3 text-[13px] font-semibold"
              >
                {t("tasks.addSubtask")}
              </button>
            </form>
          </section>
          <section aria-label={t("tasks.comments")}>
            <p className="text-ink-faint mb-1 text-[11px] font-bold tracking-[0.08em] uppercase">
              {t("tasks.comments")}
            </p>
            <ul className="grid gap-2">
              {own.map((c) => (
                <li key={c.id} className="bg-surface-2 rounded-xl px-3 py-2 text-[13px]">
                  <div className="text-ink-faint flex items-center gap-2 text-[11.5px]">
                    <b className="text-ink font-semibold">{c.author}</b>
                    {new Date(c.created_at).toLocaleString("pl-PL", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    <button
                      type="button"
                      aria-label={t("tasks.delete")}
                      className="hover:text-urgent ml-auto"
                      onClick={() => run(() => deleteComment(c.id))}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                  <p className="break-words whitespace-pre-wrap">{c.body}</p>
                </li>
              ))}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const body = String(new FormData(form).get("body") ?? "").trim();
                if (!body) return;
                run(async () => {
                  const r = await addComment(task.id, body);
                  if (!r.error) form.reset();
                  return r;
                });
              }}
            >
              <input
                name="body"
                maxLength={2000}
                placeholder={t("tasks.commentPlaceholder")}
                aria-label={t("tasks.comments")}
                className={inputCls}
              />
              <button
                type="submit"
                className="bg-ink text-bg h-9 rounded-[10px] px-3.5 text-[13px] font-semibold"
              >
                {t("tasks.send")}
              </button>
            </form>
          </section>
        </div>
      ) : null}
    </li>
  );
}

/** Срок: конкретная дата или «через N дней». */
export function DueDialog({
  onClose,
  onPick,
  today,
}: {
  onClose: () => void;
  onPick: (iso: string) => void;
  today: string;
}) {
  const [date, setDate] = useState(today);
  const [days, setDays] = useState("");
  const field =
    "border-line-strong bg-surface h-10 w-full rounded-[11px] border px-3 text-[14px] focus:border-accent focus:outline-none";
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 sm:place-items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("tasks.dueDialog")}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface grid w-full max-w-sm gap-4 rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
      >
        <div className="flex items-center">
          <h2 className="flex-1 font-serif text-[18px] font-semibold">{t("tasks.dueDialog")}</h2>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={onClose}
            className="hover:bg-surface-2 grid size-8 place-items-center rounded-lg"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
          {t("tasks.dueDate")}
          <input
            type="date"
            className={field}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <Button disabled={!date} onClick={() => onPick(dueOnDate(date))}>
          {t("tasks.dueSetDate")}
        </Button>
        <p className="text-ink-faint text-center text-[12px]">{t("tasks.dueOr")}</p>
        <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
          {t("tasks.dueDays")}
          <input
            type="number"
            min={0}
            max={730}
            inputMode="numeric"
            className={field}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            placeholder="14"
          />
        </label>
        <Button
          variant="secondary"
          disabled={days === "" || Number(days) < 0 || !Number.isInteger(Number(days))}
          onClick={() => onPick(dueInDays(Number(days)))}
        >
          {t("tasks.dueSetDays")}
        </Button>
      </div>
    </div>
  );
}
