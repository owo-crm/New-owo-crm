"use client";
import { Check, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Круглая галочка задачи (вместо системного checkbox). */
export function CheckCircle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:opacity-50",
        checked
          ? "border-[var(--ok)] bg-[var(--ok)] text-white"
          : "border-line-strong bg-surface hover:border-ink-faint",
      )}
    >
      {checked ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
    </button>
  );
}

/** Переключатель «Wymagane» и подобные. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:opacity-50",
        checked ? "bg-accent" : "bg-line-strong",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-150",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}

/** «− 3 dni +»: срок в днях с кнопками вместо цифрового поля. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 365,
  format,
  label,
  disabled,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  format: (n: number) => string;
  label: string;
  disabled?: boolean;
}) {
  const btn =
    "grid size-7 place-items-center rounded-md text-ink-soft hover:bg-surface-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--focus)]";
  return (
    <div
      role="group"
      aria-label={label}
      className="border-line-strong bg-surface inline-flex h-9 items-center gap-1 rounded-lg border px-1"
    >
      <button
        type="button"
        className={btn}
        disabled={disabled || value <= min}
        aria-label="−"
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-3.5" aria-hidden />
      </button>
      <span className="min-w-14 text-center text-[13px] font-medium tabular-nums">
        {format(value)}
      </span>
      <button
        type="button"
        className={btn}
        disabled={disabled || value >= max}
        aria-label="+"
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
