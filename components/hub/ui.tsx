"use client";

/**
 * Общие детали Hub. Всё остальное (кнопки, поля, метки, карточки) — классы hub-* из app/(hub)/hub.css.
 * Тексты приходят через props: словарь messages/pl.json в браузер не уходит.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { AnimatePresence, MotionConfig, animate, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_MOVE: [number, number, number, number] = [0.65, 0.01, 0.05, 0.99];

/* ───────────── Уведомления ───────────── */

type Toast = { id: number; text: string; undo?: () => void };
const ToastContext = createContext<(text: string, undo?: () => void) => void>(() => {});

/** toast("Zapisano") или toast("Usunięto", () => вернуть()): со вторым аргументом появится «Cofnij». */
export const useToast = () => useContext(ToastContext);

export function HubProvider({ undoLabel, children }: { undoLabel: string; children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <MotionConfig reducedMotion="user">
      <ToastContext.Provider value={show}>
        {children}
        <div
          role="status"
          className="pointer-events-none fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-5"
        >
          <AnimatePresence mode="popLayout">
            {toast && (
              <motion.div
                key={toast.id}
                className="pointer-events-auto flex min-h-11 max-w-full items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-4 font-semibold text-bg shadow-[var(--shadow-pop)]"
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, transition: { duration: 0.15 } }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
              >
                <span className={`truncate ${toast.undo ? "" : "pr-2.5"}`}>{toast.text}</span>
                {toast.undo && (
                  <button
                    type="button"
                    className="h-8 flex-none cursor-pointer rounded-full bg-bg/15 px-3.5 transition-colors hover:bg-bg/25"
                    onClick={() => {
                      toast.undo?.();
                      setToast(null);
                    }}
                  >
                    {undoLabel}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToastContext.Provider>
    </MotionConfig>
  );
}

/* ───────────── Заголовок страницы ───────────── */

/** Слова выезжают из-под маски при открытии страницы, как в CRM Адама. */
export function PageTitle({ text }: { text: string }) {
  return (
    <h1 className="hub-h text-[26px] leading-[1.12] md:text-[30px]">
      {text.split(" ").map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="-my-[.12em] inline-block overflow-hidden py-[.12em] align-top">
            <motion.span
              className="inline-block"
              initial={{ y: "115%" }}
              animate={{ y: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT, delay: i * 0.06 }}
            >
              {word}
            </motion.span>
          </span>
        </span>
      ))}
    </h1>
  );
}

/* ───────────── Сегменты (вкладки, фильтры, вид) ───────────── */

export type SegmentItem<T extends string> = {
  id: T;
  label: string;
  /** С иконкой текст прячется в подсказку. */
  icon?: ReactNode;
  count?: number;
};

/** Ряд вариантов, подложка переезжает к выбранному. На узком экране ряд прокручивается. */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  className = "",
}: {
  items: SegmentItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const on = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (on) setBox((b) => (b?.x === on.offsetLeft && b.w === on.offsetWidth ? b : { x: on.offsetLeft, w: on.offsetWidth }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [value, items.length]);
  return (
    <div
      role="group"
      aria-label={label}
      className={`hub-noscroll max-w-full overflow-x-auto rounded-full bg-surface-2 ${className}`}
    >
      <div ref={track} className="relative flex w-max min-w-full p-[3px]">
        {box && (
          <motion.span
            aria-hidden
            className="absolute inset-y-[3px] left-0 rounded-full bg-[var(--glass-3)] shadow-[0_1px_4px_rgb(0_0_0/.14),inset_0_0_0_1px_var(--line)]"
            initial={false}
            animate={{ x: box.x, width: box.w }}
            transition={{ duration: 0.34, ease: EASE_MOVE }}
          />
        )}
        {items.map((item) => {
          const on = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              aria-label={item.icon ? item.label : undefined}
              title={item.icon ? item.label : undefined}
              onClick={(e) => {
                onChange(item.id);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
              }}
              className={`relative z-[1] flex h-[34px] flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors duration-150 max-md:h-10 ${
                item.icon ? "w-10" : "px-3.5"
              } ${on ? "text-ink" : "text-ink-soft hover:text-ink"}`}
            >
              {item.icon ?? item.label}
              {item.count !== undefined && (
                <span className={`text-[12.5px] tabular-nums ${on ? "text-[var(--accent-text)]" : "text-ink-faint"}`}>{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Окно ───────────── */

/**
 * Модальное окно на <dialog>: фокус внутри, Esc и клик по фону закрывают.
 * side: панель справа. На телефоне оба вида становятся листом снизу.
 */
export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  side = false,
  width = 520,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  side?: boolean;
  width?: number;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      data-side={side}
      className="hub-modal hub-float"
      style={{ "--w": `${width}px` } as CSSProperties}
      onCancel={(e) => {
        if (e.target !== ref.current) return; // «Отмена» в окне выбора файла тоже шлёт cancel
        e.preventDefault();
        onClose();
      }}
      onClose={() => open && onClose()}
      // Закрываем, только если и нажали, и отпустили на фоне: выделение текста мышью окно не закроет.
      onPointerDown={(e) => (pressedBackdrop.current = e.target === ref.current)}
      onClick={(e) => e.target === ref.current && pressedBackdrop.current && onClose()}
    >
      <header className="flex flex-none items-center gap-3 border-b border-line py-3 pr-3 pl-5">
        <h2 id={titleId} className="hub-h min-w-0 flex-1 truncate text-[18px]">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label={closeLabel} className="hub-btn hub-btn-ghost hub-btn-icon">
          <X size={18} strokeWidth={1.75} />
        </button>
      </header>
      <div className="hub-scroll min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      {footer && (
        <footer className="flex flex-none items-center gap-2 border-t border-line px-5 py-3 max-md:pb-[max(12px,env(safe-area-inset-bottom))]">
          {footer}
        </footer>
      )}
    </dialog>
  );
}

/* ───────────── Прогресс и числа ───────────── */

/** Полоса из шагов: закрытые заливаются по очереди, текущий подсвечен. */
export function Steps({ total, done, label, tone = "accent" }: { total: number; done: number; label: string; tone?: "accent" | "ok" }) {
  const color = tone === "ok" ? "var(--ok)" : "var(--focus)";
  return (
    <div role="img" aria-label={label} className="flex gap-[3px]">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="relative h-1.5 flex-1 overflow-hidden rounded-full"
          style={{ background: i === done ? `color-mix(in srgb, ${color} 34%, transparent)` : "var(--line-strong)" }}
        >
          <motion.span
            className="absolute inset-0 origin-left rounded-full"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: i < done ? 1 : 0, backgroundColor: color }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: i * 0.04 }}
          />
        </span>
      ))}
    </div>
  );
}

/** Число, которое доезжает до нового значения. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const write = (n: number) => {
      shown.current = n;
      if (ref.current) ref.current.textContent = Math.round(n) + suffix;
    };
    if (reduce) return write(value);
    const run = animate(shown.current, value, { duration: 0.65, ease: EASE_OUT, onUpdate: write });
    return () => run.stop();
  }, [value, suffix, reduce]);
  return (
    <span ref={ref} className="tabular-nums">
      {value + suffix}
    </span>
  );
}

/* ───────────── Пустое состояние ───────────── */

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-1 px-6 py-16 text-center">
      <p className="hub-h text-[18px]">{title}</p>
      {text && <p className="max-w-[44ch] text-ink-soft">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
