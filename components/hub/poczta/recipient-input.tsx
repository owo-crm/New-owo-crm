"use client";

import { useState } from "react";
import { formatRecipients, parseRecipients, type Person } from "@/lib/hub/poczta/types";
import { hueOf } from "../avatar";
import { useMail } from "./context";

/** Поле «Do» с подсказками из контактов клиентов. Ищет по тому, что набрано после последней запятой. */
export function RecipientInput({ id, value, onChange, onSettle }: {
  id: string; value: string; onChange: (value: string) => void; onSettle: () => void;
}) {
  const { copy, clients } = useMail();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const cut = value.lastIndexOf(",") + 1;
  const typed = value.slice(cut).trim().toLowerCase();
  const taken = new Set(parseRecipients(value).people.map((p) => p.email));
  const options = clients
    .flatMap((c) => c.contacts.map((p) => ({ ...p, client: c.name })))
    .filter((p) => !taken.has(p.email) && `${p.name} ${p.email} ${p.client}`.toLowerCase().includes(typed))
    .slice(0, 6);
  const shown = open && options.length > 0;
  const index = Math.min(active, options.length - 1);
  const pick = (p: Person) => {
    const before = value.slice(0, cut).trim();
    onChange(`${before ? `${before} ` : ""}${formatRecipients([{ name: p.name, email: p.email }])}`);
    setOpen(false);
  };
  return (
    <div className="relative">
      <input
        id={id} value={value} autoComplete="off" title={copy.editor.toHint} className="hub-input"
        role="combobox" aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={shown ? `${id}-${index}` : undefined}
        onFocus={() => setOpen(!value)}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          onSettle();
        }}
        onKeyDown={(e) => {
          if (!shown) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((index + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(options[index]);
          } else if (e.key === "Escape") {
            e.preventDefault(); // закрываем подсказки, а не всё окно
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {shown && (
        <ul
          id={`${id}-list`} role="listbox" aria-label={copy.editor.to}
          className="hub-float hub-scroll absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-72 overflow-y-auto rounded-[16px] p-1.5"
        >
          {options.map((p, i) => (
            <li
              key={p.client + p.email} id={`${id}-${i}`} role="option" aria-selected={i === index}
              onPointerDown={(e) => e.preventDefault()} onClick={() => pick(p)} onPointerMove={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-[11px] px-2.5 py-2 ${i === index ? "bg-surface-2" : ""}`}
            >
              <span aria-hidden className="hub-av" style={{ "--h": hueOf(p.email), width: 28, height: 28, fontSize: 11 } as React.CSSProperties}>
                {(p.name || p.email)[0].toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name || p.email}</span>
                <span className="block truncate text-[12.5px] text-ink-faint">{p.email}</span>
              </span>
              <span className="max-w-[40%] flex-none truncate text-[12.5px] text-ink-faint">{p.client}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
