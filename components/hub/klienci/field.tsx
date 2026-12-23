"use client";

import { useId, type InputHTMLAttributes } from "react";

/** Поле с подписью, подсказкой и ошибкой, связанными для скринридера. */
export function Field({
  label,
  hint,
  error,
  ...input
}: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="hub-label">
        {label}
      </label>
      <input
        id={id}
        className="hub-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
      {note && (
        <p id={`${id}-note`} className={error ? "hub-error" : "hub-hint"}>
          {note}
        </p>
      )}
    </div>
  );
}
