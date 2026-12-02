"use client";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Пункты меню круглой «+»: столбик «пилюль» над кнопкой, плавно выезжают снизу вверх
 * (ближайшая к кнопке — первой). Всегда в DOM, чтобы работала анимация; закрытые — недоступны.
 */
export function FabMenu({
  open,
  items,
  onPick,
}: {
  open: boolean;
  items: { key: string; icon: LucideIcon; label: string }[];
  onPick: (key: string) => void;
}) {
  return (
    <ul
      role="menu"
      aria-hidden={!open}
      className={cn("flex flex-col items-end gap-2", open && "pointer-events-auto")}
    >
      {items.map(({ key, icon: Icon, label }, i) => (
        <li
          key={key}
          role="none"
          style={{ transitionDelay: open ? `${(items.length - 1 - i) * 35}ms` : "0ms" }}
          className={cn(
            "transition-[opacity,transform,visibility] duration-200 ease-out",
            open ? "visible translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0",
          )}
        >
          <button
            role="menuitem"
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => onPick(key)}
            className="bg-surface border-line hover:border-accent flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap shadow-[var(--shadow-pop)]"
          >
            <Icon className="text-accent size-4" aria-hidden />
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}
