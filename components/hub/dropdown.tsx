"use client";

/**
 * Выпадающие списки Hub вместо системных: Select (вариант из списка) и DateSelect (дата с календарём).
 * На компьютере открываются у кнопки, на телефоне листом снизу. Основа — атрибут popover:
 * работает и внутри Modal, клик мимо и Esc закрывают только список.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject, type ToggleEvent } from "react";
import { flushSync } from "react-dom";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { addDays, addMonths, monthGrid } from "@/lib/hub/calendar";

/** field: поле формы на всю ширину; pill: фильтр в шапке; bare: значение в строке свойств. */
type Variant = "field" | "pill" | "bare";

const LOOK: Record<Variant, string> = {
  field: "hub-input flex items-center gap-2.5 text-left",
  pill: "hub-btn max-w-full !justify-start !pr-3",
  bare: "hub-btn hub-btn-ghost max-w-full !justify-start !px-3 !text-ink",
};

/** Кнопка и панель с любым содержимым. Закрыть изнутри: menu.current?.hidePopover(). */
export function Dropdown({
  label,
  text,
  icon,
  variant,
  className = "",
  menu,
  role,
  minWidth = 200,
  height,
  disabled,
  onOpen,
  children,
}: {
  label: string;
  text: string;
  icon?: ReactNode;
  variant: Variant;
  className?: string;
  menu: RefObject<HTMLDivElement | null>;
  role: "listbox" | "dialog";
  minWidth?: number;
  /** Примерная высота: решает, открыть вниз или вверх. */
  height: number;
  disabled?: boolean;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Нажатие мимо закрывает только список: браузер сам пропускает его к странице под затемнением.
  // На компьютере затемнения нет, там гасим лишь клик по фону окна, иначе закрылось бы и окно.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (menu.current?.contains(target) || button.current?.contains(target)) return;
      if (!matchMedia("(max-width: 767.98px)").matches && target.tagName !== "DIALOG") return;
      // Живёт дольше эффекта: список закрывается раньше, чем приходит click.
      const stop = new AbortController();
      const { signal } = stop;
      const swallow = (click: Event) => {
        click.preventDefault();
        click.stopPropagation();
        stop.abort();
      };
      window.addEventListener("click", swallow, { capture: true, signal });
      for (const next of ["pointerdown", "pointercancel", "keydown"])
        window.addEventListener(next, () => stop.abort(), { capture: true, signal });
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, menu]);
  const place = (e: ToggleEvent<HTMLDivElement>) => {
    if (e.newState !== "open" || !button.current) return;
    const r = button.current.getBoundingClientRect();
    const width = Math.max(r.width, minWidth);
    const below = innerHeight - r.bottom - 16;
    const up = below < height && r.top > below;
    const s = e.currentTarget.style;
    s.setProperty("--x", `${Math.max(12, Math.min(r.left, innerWidth - width - 12))}px`);
    s.setProperty("--w", `${width}px`);
    s.setProperty("--top", up ? "auto" : `${r.bottom + 6}px`);
    s.setProperty("--bottom", up ? `${innerHeight - r.top + 6}px` : "auto");
    s.setProperty("--max", `${up ? r.top - 16 : below}px`);
    s.setProperty("--from", up ? "6px" : "-6px");
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        disabled={disabled}
        popoverTarget={id}
        aria-haspopup={role}
        aria-expanded={open}
        aria-label={`${label}: ${text}`}
        className={`${LOOK[variant]} cursor-pointer ${className}`}
      >
        {icon}
        <span className={`truncate ${variant === "field" ? "flex-1" : ""}`}>{text}</span>
        <ChevronDown
          size={16}
          strokeWidth={1.75}
          className={`flex-none text-ink-faint transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        className="hub-menu hub-float"
        onBeforeToggle={place}
        onToggle={(e) => {
          setOpen(e.newState === "open");
          if (e.newState === "open") onOpen?.();
        }}
        // Esc закрывает только список: обработчики клавиш под ним его не видят.
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      >
        <p aria-hidden className="hub-h flex-none px-3 pt-2 pb-2.5 text-[17px] md:hidden">
          {label}
        </p>
        {children}
      </div>
    </>
  );
}

/** Для поиска: «Łódź» находится и по «lodz». */
export const plain = (s: string) => s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "");

export type SelectOption<T extends string> = {
  id: T;
  label: string;
  /** Слева от названия: аватар, точка статуса, иконка. */
  icon?: ReactNode;
  /** Справа: например, счётчик. */
  hint?: ReactNode;
};

export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = "field",
  name,
  search,
  disabled,
  className,
}: {
  label: string;
  options: SelectOption<T>[];
  value: T;
  onChange: (id: T) => void;
  variant?: Variant;
  /** Имя поля: значение уйдёт в FormData формы. */
  name?: string;
  /** Подсказка поля поиска. Передана → над длинным списком (больше 8) появится поиск. */
  search?: string;
  disabled?: boolean;
  className?: string;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();
  const current = options.find((o) => o.id === value);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const searching = Boolean(search) && options.length > 8;
  const shown = query ? options.filter((o) => plain(o.label).includes(plain(query.trim()))) : options;
  const move = (i: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, i));
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };
  const pick = (option: SelectOption<T> | undefined) => {
    menu.current?.hidePopover();
    if (option && option.id !== value) onChange(option.id);
  };
  const onKey = (e: KeyboardEvent) => {
    const inInput = e.target === input.current;
    if (e.key === "ArrowDown") move(active + 1);
    else if (e.key === "ArrowUp") move(active - 1);
    else if (e.key === "Home" && !inInput) move(0);
    else if (e.key === "End" && !inInput) move(shown.length - 1);
    else if (e.key === "Enter" || (e.key === " " && !inInput && !typed.current.text)) pick(shown[active]);
    else if (e.key === "Tab") return void menu.current?.hidePopover();
    else if (!inInput && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Набор первых букв, как в системном списке. Пауза начинает поиск заново.
      const t = typed.current;
      t.text = (e.timeStamp - t.at < 700 ? t.text : "") + e.key.toLowerCase();
      t.at = e.timeStamp;
      const found = shown.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (found >= 0) move(found);
    } else return;
    e.preventDefault();
  };
  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <Dropdown
        label={label}
        text={current?.label ?? ""}
        icon={current?.icon}
        variant={variant}
        className={className}
        menu={menu}
        role="listbox"
        disabled={disabled}
        height={Math.min(options.length * 38 + 12, 340)}
        onOpen={() => {
          typed.current.text = "";
          setQuery("");
          // На телефоне поиск сам не открывает клавиатуру: она закрыла бы список.
          const target = searching && matchMedia("(pointer: fine)").matches ? input : list;
          target.current?.focus({ preventScroll: true });
          move(options.findIndex((o) => o.id === value));
        }}
      >
        {searching && (
          <label className="relative mb-1.5 block flex-none">
            <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
            <input
              ref={input}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKey}
              placeholder={search}
              aria-label={search}
              role="combobox"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={`${id}-${active}`}
              className="hub-input !h-9 !rounded-[10px] !pl-9 max-md:!h-11"
            />
          </label>
        )}
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          aria-activedescendant={`${id}-${active}`}
          tabIndex={-1}
          onKeyDown={onKey}
          className="hub-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain !outline-none"
        >
          {shown.map((o, i) => (
            <li
              key={o.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={o.id === value}
              onClick={() => pick(o)}
              onPointerMove={() => i !== active && setActive(i)}
              className={`flex h-[38px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 max-md:h-12 max-md:text-[16px] ${
                i === active ? "bg-surface-2" : ""
              } ${o.id === value ? "font-semibold" : ""}`}
            >
              {o.icon}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.hint !== undefined && <span className="text-[13px] font-normal text-ink-faint tabular-nums">{o.hint}</span>}
              <Check
                size={16}
                strokeWidth={2.25}
                className={`flex-none text-[var(--accent-text)] ${o.id === value ? "" : "invisible"}`}
              />
            </li>
          ))}
        </ul>
      </Dropdown>
    </>
  );
}

const fmt = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", ...options }).format(new Date(`${day}T00:00:00Z`));
const longDate = (day: string) => fmt(day, { day: "numeric", month: "long", year: "numeric" });

export type DateCopy = { none: string; clear: string; previous: string; next: string };

/** Дата «ГГГГ-ММ-ДД» или null: быстрые варианты сверху, ниже календарь. */
export function DateSelect({
  label,
  value,
  onChange,
  today,
  text,
  shortcuts = [],
  copy,
  variant = "field",
  icon,
  name,
  className,
}: {
  label: string;
  value: string | null;
  onChange: (day: string | null) => void;
  /** Сегодня по Варшаве, с сервера. */
  today: string;
  /** Подпись на кнопке, если нужна своя («Jutro»). Иначе дата словами. */
  text?: string;
  shortcuts?: { label: string; day: string }[];
  copy: DateCopy;
  variant?: Variant;
  icon?: ReactNode;
  name?: string;
  className?: string;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(value ?? today);
  const days = monthGrid(cursor);
  const pick = (day: string | null) => {
    menu.current?.hidePopover();
    if (day !== value) onChange(day);
  };
  const focusDay = (day: string) => {
    // Сразу, а не со следующим кадром: иначе быстрый Enter после стрелки выбрал бы прошлый день.
    flushSync(() => setCursor(day));
    grid.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus({ preventScroll: true });
  };
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) focusDay(addDays(cursor, step));
    else if (e.key === "PageUp" || e.key === "PageDown") focusDay(addMonths(cursor, e.key === "PageUp" ? -1 : 1));
    else return;
    e.preventDefault();
  };
  return (
    <>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <Dropdown
        label={label}
        text={text ?? (value ? longDate(value) : copy.none)}
        icon={icon}
        variant={variant}
        className={className}
        menu={menu}
        role="dialog"
        minWidth={292}
        height={400}
        onOpen={() => focusDay(value ?? today)}
      >
        <div role="group" aria-label={label} className="hub-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
          {(shortcuts.length > 0 || value) && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {shortcuts.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  aria-pressed={s.day === value}
                  onClick={() => pick(s.day)}
                  className="hub-chip !h-8 cursor-pointer hover:text-ink max-md:!h-10 max-md:!px-4 max-md:!text-[14px]"
                  data-tone={s.day === value ? "accent" : undefined}
                >
                  {s.label}
                </button>
              ))}
              {value && (
                <button
                  type="button"
                  onClick={() => pick(null)}
                  className="hub-chip !h-8 cursor-pointer !bg-transparent hover:text-ink max-md:!h-10 max-md:!text-[14px]"
                >
                  <X size={14} strokeWidth={2} />
                  {copy.clear}
                </button>
              )}
            </div>
          )}
          <div className="flex items-center">
            <p aria-live="polite" className="flex-1 pl-2 font-semibold first-letter:uppercase">
              {fmt(cursor, { month: "long", year: "numeric" })}
            </p>
            <button type="button" aria-label={copy.previous} onClick={() => setCursor(addMonths(cursor, -1))} className="hub-btn hub-btn-ghost hub-btn-icon">
              <ChevronLeft size={17} strokeWidth={1.75} />
            </button>
            <button type="button" aria-label={copy.next} onClick={() => setCursor(addMonths(cursor, 1))} className="hub-btn hub-btn-ghost hub-btn-icon">
              <ChevronRight size={17} strokeWidth={1.75} />
            </button>
          </div>
          <div aria-hidden className="grid grid-cols-7 py-1 text-center text-[12px] text-ink-faint">
            {days.slice(0, 7).map((d) => (
              <span key={d}>{fmt(d, { weekday: "short" }).replace(".", "")}</span>
            ))}
          </div>
          <div ref={grid} onKeyDown={onKey} className="grid grid-cols-7 justify-items-center gap-y-0.5">
            {days.map((d) => {
              const on = d === value;
              const other = d.slice(0, 7) !== cursor.slice(0, 7);
              return (
                <button
                  key={d}
                  type="button"
                  data-day={d}
                  tabIndex={d === cursor ? 0 : -1}
                  aria-label={longDate(d)}
                  aria-pressed={on}
                  aria-current={d === today ? "date" : undefined}
                  onClick={() => pick(d)}
                  className={`grid size-9 cursor-pointer place-items-center !rounded-full tabular-nums transition-colors duration-100 max-md:size-11 max-md:text-[16px] ${
                    on
                      ? "bg-accent font-semibold text-accent-ink"
                      : d === today
                        ? "font-semibold text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_currentColor]"
                        : other
                          ? "text-ink-faint hover:bg-surface-2"
                          : "hover:bg-surface-2"
                  }`}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      </Dropdown>
    </>
  );
}
