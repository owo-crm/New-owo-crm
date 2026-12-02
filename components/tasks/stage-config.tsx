"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/ui/picker";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { plForm } from "@/lib/format";
import { TASK_ACTIONS } from "@/lib/tasks/logic";
import type { StageTemplate } from "@/lib/tasks/queries";
import type { PipelineStage } from "@/lib/leads/types";
import {
  addStage,
  addTemplate,
  deleteStage,
  deleteTemplate,
  renameStage,
  reorderStages,
  updateTemplate,
  type TaskResult,
} from "@/lib/tasks/actions";
import { Stepper, Switch } from "./ui";
import type { Person } from "./task-item";

const NONE = "none";
const COLS =
  "grid gap-2 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_minmax(0,1fr)_5.5rem_2.25rem] md:items-center md:gap-3";
const field =
  "border-line-strong bg-surface h-9 rounded-lg border px-3 text-[13.5px] focus:border-ink focus:outline-none";

/** Konfiguracja etapów lejka i szablonów zadań, które tworzą się, gdy klient wchodzi na etap. */
export function StageConfig({
  stages,
  templates,
  team,
}: {
  stages: PipelineStage[];
  templates: StageTemplate[];
  team: Person[];
}) {
  const router = useRouter();
  const sorted = [...stages].sort((a, b) => a.position - b.position);
  const open = sorted.filter((s) => s.kind === "open");
  const [selected, setSelected] = useState(open[0]?.key ?? sorted[0]?.key);
  const [error, setError] = useState("");
  const [newStage, setNewStage] = useState("");
  const [pending, start] = useTransition();
  const stage = sorted.find((s) => s.key === selected);
  const rows = templates.filter((x) => x.stage_key === selected);

  const run = (fn: () => Promise<TaskResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else {
        setError("");
        after?.();
        router.refresh();
      }
    });

  const move = (key: string, dir: -1 | 1) => {
    const keys = open.map((s) => s.key);
    const i = keys.indexOf(key);
    const j = i + dir;
    if (j < 0 || j >= keys.length) return;
    [keys[i], keys[j]] = [keys[j], keys[i]];
    run(() => reorderStages(keys));
  };
  const days = (n: number) => `${n} ${plForm(n, "dzień", "dni", "dni")}`;
  const save = (row: StageTemplate, patch: Partial<StageTemplate>) => {
    const m = { ...row, ...patch };
    run(() =>
      updateTemplate(row.id, {
        title: m.title,
        assignee: m.assignee_user_id,
        dueDays: m.due_days,
        autoAction: m.auto_action,
        required: m.required,
      }),
    );
  };

  return (
    <div className={cn("grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]", pending && "opacity-70")}>
      <section aria-label={t("tasks.cfg.stages")}>
        <h2 className="text-ink-faint mb-2 text-[11px] font-bold tracking-[0.08em] uppercase">
          {t("tasks.cfg.stages")}
        </h2>
        <ul className="grid gap-1.5">
          {sorted.map((s, idx) => (
            <li
              key={s.key}
              className={cn(
                "bg-surface border-line flex items-center gap-1 rounded-[14px] border pl-3",
                s.key === selected && "border-accent",
              )}
            >
              <button
                type="button"
                className="h-10 min-w-0 flex-1 truncate text-left text-[14px]"
                onClick={() => setSelected(s.key)}
              >
                <span className="font-medium">
                  {idx + 1}. {s.label_pl}
                </span>
                <small className="text-ink-faint ml-2 text-[12px]">
                  {templates.filter((x) => x.stage_key === s.key).length}{" "}
                  {t("tasks.cfg.tasksShort")}
                </small>
              </button>
              {s.kind === "open" ? (
                <>
                  <button
                    type="button"
                    aria-label={t("tasks.cfg.up")}
                    className="border-line hover:bg-surface-2 mr-1.5 grid size-7 place-items-center rounded-md border"
                    onClick={() => move(s.key, -1)}
                  >
                    <ArrowUp className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={t("tasks.cfg.down")}
                    className="border-line hover:bg-surface-2 mr-1.5 grid size-7 place-items-center rounded-md border"
                    onClick={() => move(s.key, 1)}
                  >
                    <ArrowDown className="size-3.5" aria-hidden />
                  </button>
                </>
              ) : (
                <span className="text-ink-faint pr-3 text-[12px]">
                  {t(s.kind === "won" ? "tasks.cfg.won" : "tasks.cfg.lost")}
                </span>
              )}
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newStage.trim())
              run(
                () => addStage(newStage),
                () => setNewStage(""),
              );
          }}
        >
          <input
            value={newStage}
            onChange={(e) => setNewStage(e.target.value)}
            maxLength={100}
            placeholder={t("tasks.cfg.newStage")}
            aria-label={t("tasks.cfg.newStage")}
            className={cn(field, "min-w-0 flex-1")}
          />
          <Button type="submit" variant="secondary" aria-label={t("tasks.cfg.addStage")}>
            <Plus className="size-4" aria-hidden />
          </Button>
        </form>
      </section>

      <section
        aria-label={t("tasks.cfg.tasks")}
        className="bg-surface border-line rounded-[18px] border p-5 sm:p-6"
      >
        {stage ? (
          <>
            <div className="mb-4 flex items-end gap-3">
              <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
                {t("tasks.cfg.stageName")}
                <input
                  key={stage.key}
                  defaultValue={stage.label_pl}
                  maxLength={100}
                  aria-label={t("tasks.cfg.stageName")}
                  className={cn(field, "w-72 font-normal")}
                  onBlur={(e) =>
                    e.target.value.trim() &&
                    e.target.value !== stage.label_pl &&
                    run(() => renameStage(stage.key, e.target.value))
                  }
                />
              </label>
            </div>
            <h2 className="text-ink-faint mt-5 mb-1 text-[11px] font-bold tracking-[0.08em] uppercase">
              {t("tasks.cfg.tasksOf")}
            </h2>
            <p className="text-ink-soft mb-3 text-[13px]">{t("tasks.cfg.hint")}</p>
            <div
              className={cn(
                COLS,
                "text-ink-faint hidden px-0.5 text-[11px] font-bold tracking-[0.08em] uppercase md:grid",
              )}
            >
              <span>{t("tasks.form.title")}</span>
              <span>{t("tasks.assignee")}</span>
              <span>{t("tasks.cfg.dueDays")}</span>
              <span>{t("tasks.cfg.auto")}</span>
              <span className="text-center whitespace-nowrap">{t("tasks.required")}</span>
              <span />
            </div>
            <ul>
              {rows.map((row) => (
                <li key={row.id} className={cn(COLS, "border-line border-b border-dashed py-3")}>
                  <input
                    defaultValue={row.title}
                    maxLength={200}
                    aria-label={t("tasks.form.title")}
                    className={cn(field, "w-full")}
                    onBlur={(e) =>
                      e.target.value.trim() &&
                      e.target.value !== row.title &&
                      save(row, { title: e.target.value })
                    }
                  />
                  <Picker
                    aria-label={t("tasks.assignee")}
                    value={row.assignee_user_id ?? NONE}
                    onChange={(e) =>
                      save(row, {
                        assignee_user_id: e.target.value === NONE ? null : e.target.value,
                      })
                    }
                  >
                    <option value={NONE}>{t("tasks.unassigned")}</option>
                    {team.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Picker>
                  <Stepper
                    value={row.due_days}
                    onChange={(n) => save(row, { due_days: n })}
                    format={days}
                    label={t("tasks.cfg.dueDays")}
                  />
                  <Picker
                    aria-label={t("tasks.cfg.auto")}
                    value={row.auto_action ?? NONE}
                    onChange={(e) =>
                      save(row, {
                        auto_action:
                          e.target.value === NONE
                            ? null
                            : (e.target.value as StageTemplate["auto_action"]),
                      })
                    }
                  >
                    <option value={NONE}>{t("tasks.cfg.autoNone")}</option>
                    {TASK_ACTIONS.map((a) => (
                      <option key={a} value={a}>
                        {t(`tasks.auto.${a}` as MessageKey)}
                      </option>
                    ))}
                  </Picker>
                  <label className="flex items-center justify-between gap-2 text-[13px] md:justify-center">
                    <span className="md:sr-only">{t("tasks.required")}</span>
                    <Switch
                      checked={row.required}
                      onChange={(v) => save(row, { required: v })}
                      label={t("tasks.required")}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={t("tasks.cfg.deleteTask")}
                    className="hover:bg-surface-2 text-ink-soft grid size-9 place-items-center justify-self-end rounded-lg"
                    onClick={() => run(() => deleteTemplate(row.id))}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <Button
              className="mt-3"
              variant="secondary"
              onClick={() =>
                run(() =>
                  addTemplate({
                    stageKey: stage.key,
                    title: t("tasks.cfg.newTaskTitle"),
                    assignee: null,
                    dueDays: 1,
                    autoAction: null,
                    required: false,
                  }),
                )
              }
            >
              <Plus className="size-4" aria-hidden />
              {t("tasks.cfg.addTask")}
            </Button>
            <p className="text-ink-faint mt-3 flex items-center justify-end gap-4 text-[12px]">
              {stage.kind === "open" && stage.key !== "new" && stage.key !== "contacted" ? (
                <button
                  type="button"
                  className="hover:text-urgent underline"
                  onClick={() =>
                    run(
                      () => deleteStage(stage.key),
                      () => setSelected(open[0]?.key),
                    )
                  }
                >
                  {t("tasks.cfg.deleteStage")}
                </button>
              ) : null}
              {t("tasks.cfg.autosaved")}
            </p>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-urgent mt-3 text-[13px]">
            {error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
