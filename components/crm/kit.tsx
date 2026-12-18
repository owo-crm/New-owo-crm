"use client";
/** Базовые детали CRM, адаптированные из шаблона Corbel (Code and Chill). */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { ArrowUp, Info, X } from "lucide-react";

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "?";
export const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      className="cb-av"
      style={{ ["--h" as string]: String(hueOf(name)), width: size, height: size, fontSize: size <= 28 ? 11 : 12 } as CSSProperties}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  );
}

/** Число, которое «доезжает» до значения. */
export function Count({ value, format, duration = 1.2, delay = 0 }: { value: number; format: (n: number) => string; duration?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

export function Delta({ v }: { v: number }) {
  const down = v < 0;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      {Math.abs(v * 100).toFixed(0)}%
    </span>
  );
}

export function InfoDot({ text }: { text: string }) {
  // Подсказка по клику/тапу (на телефоне нет наведения); на ПК — ещё и по наведению.
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(260, window.innerWidth - 24);
    setPos({ x: Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2)), y: r.bottom + 8 });
  };
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => {
      if (e.type === "pointerdown" && ref.current?.contains(e.target as Node)) return;
      setPos(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos]);
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="cb-faint -m-1.5 inline-grid place-items-center rounded-full p-1.5"
        aria-label={text}
        aria-expanded={Boolean(pos)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pos) setPos(null);
          else show();
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && setPos(null)}
        onBlur={() => setPos(null)}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      {pos && (
        <span role="tooltip" className="cb-tip fixed z-[80] rounded-xl px-3 py-2 text-left text-[12.5px] font-normal leading-snug" style={{ left: pos.x, top: pos.y, width: "min(260px, calc(100vw - 24px))" }}>
          {text}
        </span>
      )}
    </>
  );
}

/** Сегменты одинаковой ширины: «пилюля» ездит только по x. */
export function Segmented<T extends string>({ items, value, onChange, label, small = false }: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const wrap = useRef<HTMLDivElement>(null);
  // Подложка меряет реальную кнопку: вкладки бывают разной ширины.
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const btn = el.querySelectorAll<HTMLButtonElement>("button")[i];
      if (btn) setBox((b) => (b && b.x === btn.offsetLeft && b.w === btn.offsetWidth ? b : { x: btn.offsetLeft, w: btn.offsetWidth }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll("button").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [i, items.length]);
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (next) onChange(next.id);
  };
  return (
    <div ref={wrap} role="group" aria-label={label} onKeyDown={onKey} className="cb-well relative inline-grid auto-cols-[minmax(max-content,1fr)] grid-flow-col rounded-full p-[3px]">
      {box && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[3px] left-0 block rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          initial={false}
          animate={{ x: box.x, width: box.w }}
          transition={{ duration: 0.5, ease: EXPO }}
        />
      )}
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {it.count !== undefined && (
              <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] ${on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"}`}>{it.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Табы с «пилюлей», чьи края едут по отдельности (тянется к новому табу, не масштабируется). */
export function PillTabs<T extends string>({ items, value, onSelect, label }: {
  items: { id: T; label: string; count?: number }[];
  value: T | null;
  onSelect: (v: T) => void;
  label: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const overlay = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = value ? box.querySelector<HTMLElement>(`[data-tab="${value}"]`) : null;
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth;
      const H = box.offsetHeight;
      const L0 = el.offsetLeft;
      const R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];
      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        op.set(1);
        // При гидратации подписка motion ещё не готова — пишем стиль напрямую.
        if (overlay.current) {
          overlay.current.style.clipPath = `inset(${el.offsetTop}px ${R0}px ${H - (el.offsetTop + el.offsetHeight)}px ${L0}px round 999px)`;
          overlay.current.style.opacity = "1";
        }
        return;
      }
      const right = L0 > p[0];
      animate(l, L0, { duration: right ? 0.55 : 0.36, ease: right ? IN_OUT : CALM });
      animate(r, R0, { duration: right ? 0.36 : 0.55, ease: right ? CALM : IN_OUT });
    },
    [value, reduce, l, r, t, b, op],
  );
  useLayoutEffect(() => {
    place(true);
  }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);
  const row = (copy: boolean) =>
    items.map((it) => {
      const inner = (
        <>
          {it.label}
          {it.count ? (
            <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copy ? "bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15" : "cb-well"}`}>{it.count}</span>
          ) : null}
        </>
      );
      const cls = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-[13.5px] font-semibold";
      return copy ? (
        <span key={it.id} className={cls}>{inner}</span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-current={it.id === value ? "page" : undefined}
          onClick={() => onSelect(it.id)}
          className={`${cls} relative z-[1] transition-colors ${it.id === value ? "" : "hover:bg-[var(--cb-well)]"}`}
        >
          {inner}
        </button>
      );
    });
  return (
    <nav aria-label={label} className="cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)]">
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {row(false)}
        <motion.span
          ref={overlay}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex gap-0.5 bg-[var(--cb-pill)] p-1 text-[var(--cb-on-pill)]"
          style={{ clipPath: clip, opacity: op }}
        >
          {row(true)}
        </motion.span>
      </div>
    </nav>
  );
}

/** Буквы выезжают из маски по словам. */
export function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1 aria-label={text} className="whitespace-nowrap text-[28px] font-semibold leading-[1.04] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="-mb-[.08em] inline-block overflow-hidden pb-[.08em] align-top">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

/** Карточка, которая «приземляется» по порядку чтения. */
export function Land({ i = 0, className = "", children, label }: { i?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <motion.section
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </motion.section>
  );
}

/** Боковая панель, плавающая внутри окна (на телефоне — на весь экран). */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // onClose в ref: иначе новый onClose на каждом рендере перезапускал эффект и уводил фокус с поля (клавиатура закрывалась).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const tm = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(tm);
      window.removeEventListener("keydown", onKey);
      back?.focus();
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-[rgba(14,24,32,.28)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : "Szczegóły"}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(480px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.55, ease: EXPO }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
              <h2 className="min-w-0 truncate text-[22px] font-bold tracking-[-0.02em]">{title}</h2>
              <button ref={closeRef} type="button" onClick={onClose} aria-label="Zamknij" className="cb-muted ml-auto grid h-9 w-9 flex-none place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">{children}</div>
            {footer && <div className="flex items-center gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full p-[3px] transition-colors duration-300 ${on ? "bg-[var(--cb-pill)]" : "bg-[var(--cb-line-2)]"}`}
    >
      <motion.span
        aria-hidden="true"
        className={`block h-[22px] w-[22px] rounded-full shadow-[0_1px_3px_rgba(0,0,0,.2)] ${on ? "bg-[var(--cb-on-pill)]" : "bg-white"}`}
        initial={false}
        animate={{ x: on ? 20 : 0 }}
        transition={{ duration: 0.4, ease: CALM }}
      />
    </button>
  );
}

export function Field({ label, children, hint, err, wide = false }: { label: string; children: ReactNode; hint?: string; err?: string | null; wide?: boolean }) {
  return (
    <label className={`grid min-w-0 gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="cb-muted text-[12.5px] font-semibold">{label}</span>
      {children}
      {err ? <span className="text-[12px] font-semibold text-[var(--cb-down)]">{err}</span> : hint ? <span className="cb-faint text-[12px]">{hint}</span> : null}
    </label>
  );
}

export function SetCard({ i, title, sub, children, action }: { i: number; title: string; sub: string; children: ReactNode; action?: ReactNode }) {
  return (
    <motion.section
      aria-label={title}
      className="cb-pane grid gap-[18px] p-4 sm:px-[22px] sm:py-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: CALM, delay: 0.05 + i * 0.07 }}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          <p className="cb-faint mt-0.5 text-[13px]">{sub}</p>
        </div>
        {action}
      </header>
      {children}
    </motion.section>
  );
}

export function Row({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <span className="grid min-w-0 flex-1 basis-[220px] gap-px">
        <b className="font-semibold">{title}</b>
        <small className="cb-faint text-[12.5px]">{desc}</small>
      </span>
      {children}
    </div>
  );
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Форматы: злотые из грошей, числа. */
export const zl = (grosze: number) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(grosze / 100);
export const zl2 = (grosze: number) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(grosze / 100);
export const num = (n: number) => Math.round(n).toLocaleString("pl-PL");
export function relTime(iso: string) {
  const min = (Date.now() - new Date(iso).getTime()) / 60000;
  if (min < 1) return "przed chwilą";
  if (min < 60) return `${Math.round(min)} min temu`;
  if (min < 1440) return `${Math.round(min / 60)} godz. temu`;
  const d = Math.round(min / 1440);
  return d === 1 ? "wczoraj" : `${d} dni temu`;
}
