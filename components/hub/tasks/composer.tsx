"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Flag, ListChecks, Plus, X } from "lucide-react";
import { addDays, weekday, type NewTask } from "@/lib/hub/tasks";
import { ClientPicker, PersonPicker, type Lookups } from "./shared";

/** Быстрые сроки. «Poniedziałek» не показываем, если это и есть завтра. */
export function DuePicker({
  value,
  today,
  copy,
  onChange,
}: {
  value: string | null;
  today: string;
  copy: Lookups["copy"];
  onChange: (day: string | null) => void;
}) {
  // Воскресенье: понедельник это завтра.
  const monday = addDays(today, 8 - weekday(today));
  const options = [
    { day: today, label: copy.due.today },
    { day: addDays(today, 1), label: copy.due.tomorrow },
    ...(monday === addDays(today, 1) ? [] : [{ day: monday, label: copy.composer.monday }]),
  ];
  return (
    <div role="group" aria-label={copy.composer.due} className="flex flex-wrap items-center gap-1">
      {options.map((o) => (
        <button
          key={o.day}
          type="button"
          aria-pressed={value === o.day}
          onClick={() => onChange(value === o.day ? null : o.day)}
          className="zd-pick"
        >
          {o.label}
        </button>
      ))}
      <input
        type="date"
        aria-label={copy.composer.due}
        className="hub-input zd-select"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      />
      {value && (
        <button
          type="button"
          aria-label={copy.detail.clearDate}
          title={copy.detail.clearDate}
          onClick={() => onChange(null)}
          className="zd-pick -ml-1"
        >
          <X size={15} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

/**
 * Новая задача одной строкой: Enter добавляет и оставляет курсор, можно вписать несколько подряд.
 * Клиент, человек и срок остаются выбранными для следующей.
 */
export function Composer({
  lookups,
  defaults,
  inputRef,
  onAdd,
  canOnboard,
  onOnboarding,
}: {
  lookups: Lookups;
  defaults: { clientId: string | null; assigneeId: string | null };
  inputRef: RefObject<HTMLInputElement | null>;
  onAdd: (input: NewTask) => void;
  /** У клиента ещё нет онбординга. */
  canOnboard: (clientId: string) => boolean;
  onOnboarding: (clientId: string, assigneeId: string | null) => void;
}) {
  const { copy, clients, team, today } = lookups;
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);
  const [clientId, setClient] = useState(defaults.clientId);
  const [assigneeId, setAssignee] = useState(defaults.assigneeId);
  const [dueOn, setDue] = useState<string | null>(null);
  const [high, setHigh] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // Строка сворачивается, когда из неё ушли. При нажатии мышью ждём сам клик: свернись она раньше,
  // список сдвинулся бы под курсором и клик попал бы мимо задачи.
  const empty = !title.trim();
  useEffect(() => {
    if (!open || !empty) return;
    let pressing = false;
    const outside = (e: Event) => !form.current?.contains(e.target as Node);
    const onDown = () => (pressing = true);
    const onClick = (e: Event) => {
      pressing = false;
      if (outside(e)) setOpen(false);
    };
    const onFocus = (e: Event) => {
      if (!pressing && outside(e)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("click", onClick);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("click", onClick);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open, empty]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return inputRef.current?.focus();
    onAdd({ title, clientId, assigneeId, dueOn, priority: high ? "high" : "normal" });
    setTitle("");
    setHigh(false);
    inputRef.current?.focus();
  };

  return (
    <form
      ref={form}
      onSubmit={submit}
      className="zd-composer"
      data-open={open || undefined}
      onFocus={() => setOpen(true)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        setTitle("");
        setOpen(false);
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <div className="flex items-center gap-3 px-4">
        <Plus size={18} strokeWidth={1.75} className="flex-none text-ink-faint" aria-hidden />
        <input
          ref={inputRef}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={copy.composer.placeholder}
          aria-label={copy.composer.open}
          enterKeyHint="done"
          autoComplete="off"
          className="zd-bare h-11 min-w-0 flex-1"
        />
        {open && (
          <button type="submit" disabled={!title.trim()} className="hub-btn hub-btn-pri zd-small">
            {copy.composer.add}
          </button>
        )}
      </div>
      {open && (
        <div className="zd-options">
          <ClientPicker
            value={clientId}
            clients={clients}
            label={copy.composer.client}
            internal={copy.filters.internal}
            onChange={setClient}
          />
          <PersonPicker value={assigneeId} team={team} label={copy.composer.person} onChange={setAssignee} />
          <DuePicker value={dueOn} today={today} copy={copy} onChange={setDue} />
          <button type="button" aria-pressed={high} onClick={() => setHigh(!high)} className="zd-pick">
            <Flag size={14} strokeWidth={2} aria-hidden />
            {copy.composer.high}
          </button>
          {clientId && canOnboard(clientId) && (
            <button type="button" onClick={() => onOnboarding(clientId, assigneeId)} className="zd-pick zd-link">
              <ListChecks size={15} strokeWidth={1.75} aria-hidden />
              {copy.composer.onboarding}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
