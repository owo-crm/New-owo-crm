"use client";

import { CalendarDays, CircleDashed } from "lucide-react";
import { Avatar } from "@/components/hub/avatar";
import { DateSelect, Select, type DateCopy } from "@/components/hub/dropdown";
import { addDays } from "@/lib/hub/calendar";
import { fill } from "@/lib/hub/fill";
import type { HubProfile } from "@/lib/hub/profile";
import { TASK_STATUSES, dueTag, shortDay, weekday, type HubTask, type TaskStatus } from "@/lib/hub/tasks";
import type { ClientOption } from "@/lib/hub/tasks-repository";
import type pl from "@/messages/pl.json";

export type TasksCopy = (typeof pl)["hub"]["tasks"];
export type Lookups = {
  team: HubProfile[];
  clients: ClientOption[];
  me: string;
  today: string;
  copy: TasksCopy;
  /** Подписи общего календаря. */
  date: DateCopy;
};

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

const dueLabel = (tag: NonNullable<ReturnType<typeof dueTag>>, copy: TasksCopy) =>
  tag.kind === "date" ? tag.label : tag.kind === "overdue" ? fill(copy.due.overdue, { n: tag.days }) : copy.due[tag.kind];

export function DueTag({ due, today, copy, done }: { due: string | null; today: string; copy: TasksCopy; done?: boolean }) {
  // У закрытой задачи срок уже никого не торопит: показываем просто дату.
  const tag = due && done ? { kind: "date" as const, label: shortDay(due) } : dueTag(due, today);
  if (!tag) return null;
  return (
    <span className="hub-chip" data-tone={DUE_TONE[tag.kind]}>
      {dueLabel(tag, copy)}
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

/** Поля задачи списками: bare в карточке, pill в строке новой задачи и в фильтрах. */
type Look = "bare" | "pill";

export function StatusPicker({ value, copy, onChange }: { value: TaskStatus; copy: TasksCopy; onChange: (s: TaskStatus) => void }) {
  return (
    <Select
      label={copy.status.label}
      variant="bare"
      value={value}
      onChange={onChange}
      options={TASK_STATUSES.map((id) => ({
        id,
        label: copy.status[id],
        icon: <span aria-hidden className="zd-dot" data-status={id} />,
      }))}
    />
  );
}

export function PersonPicker({
  value,
  lookups: { team, copy },
  variant,
  onChange,
}: {
  value: string | null;
  lookups: Lookups;
  variant: Look;
  onChange: (id: string | null) => void;
}) {
  return (
    <Select
      label={copy.composer.person}
      variant={variant}
      className="zd-value"
      value={team.some((p) => p.userId === value) ? value! : ""}
      onChange={(id) => onChange(id || null)}
      options={[
        ...team.map((p) => ({ id: p.userId, label: personName(p)!, icon: <Avatar profile={p} size={20} /> })),
        { id: "", label: copy.row.nobody, icon: <CircleDashed size={19} strokeWidth={1.5} className="flex-none text-ink-faint" aria-hidden /> },
      ]}
    />
  );
}

export function ClientPicker({
  value,
  lookups: { clients, copy },
  variant,
  disabled,
  onChange,
}: {
  value: string | null;
  lookups: Lookups;
  variant: Look;
  disabled?: boolean;
  onChange: (id: string | null) => void;
}) {
  return (
    <Select
      label={copy.composer.client}
      variant={variant}
      className="zd-value"
      search={copy.filters.findClient}
      disabled={disabled}
      value={value ?? ""}
      onChange={(id) => onChange(id || null)}
      options={[{ id: "", label: copy.filters.internal }, ...clients.map((c) => ({ id: c.id, label: c.name }))]}
    />
  );
}

export function DuePicker({
  value,
  lookups: { today, copy, date },
  variant,
  done,
  onChange,
}: {
  value: string | null;
  lookups: Lookups;
  variant: Look;
  done?: boolean;
  onChange: (day: string | null) => void;
}) {
  const tomorrow = addDays(today, 1);
  const monday = addDays(today, 8 - weekday(today));
  const tag = done ? null : dueTag(value, today);
  return (
    <DateSelect
      label={copy.composer.due}
      variant={variant}
      className={`zd-value ${tag?.kind === "overdue" ? "!text-urgent" : ""}`}
      value={value}
      onChange={onChange}
      today={today}
      // Дальние даты календарь сам пишет словами.
      text={tag && tag.kind !== "date" ? dueLabel(tag, copy) : undefined}
      icon={<CalendarDays size={17} strokeWidth={1.75} className="flex-none text-ink-faint" aria-hidden />}
      copy={date}
      shortcuts={[
        { label: copy.due.today, day: today },
        { label: copy.due.tomorrow, day: tomorrow },
        // В воскресенье понедельник это и есть завтра.
        ...(monday === tomorrow ? [] : [{ label: copy.composer.monday, day: monday }]),
      ]}
    />
  );
}

export const doneCount = (children: HubTask[]) => children.filter((c) => c.status === "done").length;
