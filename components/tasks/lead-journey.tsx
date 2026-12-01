"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { editLead, undoLead } from "@/lib/leads/actions";
import { blockingTasks, type TaskRow } from "@/lib/tasks/logic";
import type { PipelineStage } from "@/lib/leads/types";
import { TaskItem, type Person } from "./task-item";

/**
 * Karta «Droga» klienta w kabinecie agencji: etapy jako oś, bieżący etap z listą zadań
 * (wykonawca + termin), przejście dalej z bramką na zadania wymagane.
 */
export function LeadJourney({
  leadId,
  version,
  stageKey,
  stages,
  tasks,
  team,
  today,
}: {
  leadId: string;
  version: string;
  stageKey: string;
  stages: PipelineStage[];
  tasks: TaskRow[];
  team: Person[];
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<string | null>(null);
  const [force, setForce] = useState(false);

  const ordered = [...stages].sort((a, b) => a.position - b.position);
  const idx = ordered.findIndex((s) => s.key === stageKey);
  const current = ordered[idx];
  const next = ordered.slice(idx + 1).find((s) => s.kind !== "lost");
  const blockers = blockingTasks(tasks, stageKey);
  const stageTasks = tasks.filter((t0) => t0.stage_key === stageKey);
  const other = tasks.filter((t0) => t0.stage_key !== stageKey && !t0.done_at);
  const doneCount = (key: string) =>
    tasks.filter((t0) => t0.stage_key === key && t0.done_at).length;

  function go(key: string) {
    start(async () => {
      const r = await editLead(leadId, version, "stage_key", key);
      if (r.error) setError(r.error);
      else {
        setError("");
        setForce(false);
        setUndo(r.eventId ?? null);
        router.refresh();
        setTimeout(() => setUndo(null), 8000);
      }
    });
  }

  if (!current) return null;
  return (
    <section
      className="bg-surface border-line rounded-2xl border p-4 shadow-[var(--shadow)] sm:p-5"
      aria-label={t("tasks.journey")}
    >
      <ol className="mb-4 flex flex-wrap items-center gap-1.5 text-[12.5px]">
        {ordered
          .filter((s) => s.kind !== "lost" || s.key === stageKey)
          .map((s, i) => {
            const state = i < idx ? "done" : s.key === stageKey ? "cur" : "todo";
            return (
              <li
                key={s.key}
                aria-current={state === "cur" ? "step" : undefined}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-full border px-2.5",
                  state === "cur" && "border-accent bg-accent text-accent-ink font-medium",
                  state === "done" && "text-ink-soft",
                  state === "todo" && "text-ink-faint border-dashed",
                )}
              >
                {state === "done" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
                {s.label_pl}
                {state === "done" && doneCount(s.key) > 0 ? (
                  <span className="text-ink-faint tabular-nums">· {doneCount(s.key)}</span>
                ) : null}
              </li>
            );
          })}
      </ol>

      <h2 className="text-[16px] font-semibold">{current.label_pl}</h2>
      {stageTasks.length === 0 ? (
        <p className="text-ink-soft mt-2 text-[13.5px]">{t("tasks.stageEmpty")}</p>
      ) : (
        <ul className="divide-line mt-1 divide-y">
          {stageTasks.map((task) => (
            <TaskItem key={task.id} task={task} team={team} today={today} onError={setError} />
          ))}
        </ul>
      )}

      {other.length > 0 ? (
        <>
          <h3 className="text-ink-soft mt-4 text-[12.5px] font-medium tracking-wide uppercase">
            {t("tasks.otherOpen")}
          </h3>
          <ul className="divide-line divide-y">
            {other.map((task) => (
              <TaskItem key={task.id} task={task} team={team} today={today} onError={setError} />
            ))}
          </ul>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-urgent mt-3 text-[13px]">
          {error}
        </p>
      ) : null}

      {next ? (
        <div className="border-line mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
          {blockers.length > 0 && !force ? (
            <>
              <p className="text-ink-soft flex-1 basis-56 text-[13px]">
                {t("tasks.blocked", { count: blockers.length })}
              </p>
              <Button variant="secondary" onClick={() => setForce(true)}>
                {t("tasks.forceAnyway")}
              </Button>
            </>
          ) : (
            <Button onClick={() => go(next.key)} disabled={pending}>
              {t("tasks.goNext", { stage: next.label_pl })}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          )}
        </div>
      ) : null}

      {undo ? (
        <div
          role="status"
          className="bg-ink text-bg fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg px-4 py-2.5 text-[13.5px] shadow-[var(--shadow-pop)]"
        >
          {t("tasks.stageChanged")}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() =>
              start(async () => {
                const r = await undoLead(leadId, undo);
                setUndo(null);
                if (r.error) setError(r.error);
                else router.refresh();
              })
            }
          >
            {t("tasks.undo")}
          </button>
        </div>
      ) : null}
    </section>
  );
}
