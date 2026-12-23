"use client";

import { CircleDashed } from "lucide-react";
import { Avatar } from "@/components/hub/avatar";
import type { HubProfile } from "@/lib/hub/profile";
import { dueTag, shortDay, type HubTask } from "@/lib/hub/tasks";
import type { ClientOption } from "@/lib/hub/tasks-repository";
import type pl from "@/messages/pl.json";

export type TasksCopy = (typeof pl)["hub"]["tasks"];
export type Lookups = { team: HubProfile[]; clients: ClientOption[]; me: string; today: string; copy: TasksCopy };

/** Подстановка {name} в тексты, пришедшие с сервера. */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export const personName = (p: HubProfile | undefined) => (p ? p.firstName || p.email : null);

export function CheckButton({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-label={label} aria-checked={done} onClick={onClick} className="hub-check">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </button>
  );
}

const DUE_TONE = { overdue: "urgent", today: "hold", tomorrow: undefined, date: undefined } as const;

export function DueTag({ due, today, copy, done }: { due: string | null; today: string; copy: TasksCopy; done?: boolean }) {
  // У закрытой задачи срок уже никого не торопит: показываем просто дату.
  const tag = due && done ? { kind: "date" as const, label: shortDay(due) } : dueTag(due, today);
  if (!tag) return null;
  const label =
    tag.kind === "date" ? tag.label : tag.kind === "overdue" ? fill(copy.due.overdue, { n: tag.days }) : copy.due[tag.kind];
  return (
    <span className="hub-chip" data-tone={DUE_TONE[tag.kind]}>
      {label}
    </span>
  );
}

export function Assignee({ id, team, size = 22, label }: { id: string | null; team: HubProfile[]; size?: number; label: string }) {
  const p = team.find((x) => x.userId === id);
  if (!p) {
    return (
      <span title={label} className="grid flex-none place-items-center text-ink-faint" style={{ width: size, height: size }}>
        <CircleDashed size={size - 3} strokeWidth={1.5} aria-hidden />
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <span title={personName(p)!}>
      <Avatar profile={p} size={size} />
      <span className="sr-only">{personName(p)}</span>
    </span>
  );
}

/** Выбор человека одним нажатием: нас трое, выпадающий список не нужен. Повторное нажатие снимает. */
export function PersonPicker({
  value,
  team,
  label,
  onChange,
}: {
  value: string | null;
  team: HubProfile[];
  label: string;
  onChange: (id: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      {team.map((p) => (
        <button
          key={p.userId}
          type="button"
          aria-pressed={value === p.userId}
          onClick={() => onChange(value === p.userId ? null : p.userId)}
          className="zd-pick"
        >
          <Avatar profile={p} size={20} />
          {personName(p)}
        </button>
      ))}
    </div>
  );
}

export function ClientPicker({
  value,
  clients,
  label,
  internal,
  disabled,
  onChange,
}: {
  value: string | null;
  clients: ClientOption[];
  label: string;
  internal: string;
  disabled?: boolean;
  onChange: (id: string | null) => void;
}) {
  return (
    <select
      aria-label={label}
      className="hub-input zd-select"
      disabled={disabled}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{internal}</option>
      {clients.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

export const doneCount = (children: HubTask[]) => children.filter((c) => c.status === "done").length;
