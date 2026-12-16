"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { ChartColumn, LogOut, Moon, Settings, Sun, Users } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { CRM_STYLE, type CrmPalette, type CrmTheme } from "./style";
import { Avatar, EXPO, PillTabs, RiseTitle } from "./kit";

type Look = {
  theme: CrmTheme;
  palette: CrmPalette;
  setTheme: (t: CrmTheme, el?: HTMLElement | null) => void;
  setPalette: (p: CrmPalette) => void;
  toast: (text: string) => void;
};
const LookCtx = createContext<Look | null>(null);
export const useLook = () => {
  const v = useContext(LookCtx);
  if (!v) throw new Error("useLook outside CrmShell");
  return v;
};

type PageId = "kampanie" | "leady" | "ustawienia";
const PAGES: { id: PageId; label: string; href: string; icon: typeof Users }[] = [
  { id: "kampanie", label: "Kampanie", href: "/crm", icon: ChartColumn },
  { id: "leady", label: "Leady", href: "/crm/leady", icon: Users },
  { id: "ustawienia", label: "Ustawienia", href: "/crm/ustawienia", icon: Settings },
];
const pageOf = (path: string): PageId =>
  path.startsWith("/crm/leady") ? "leady" : path.startsWith("/crm/ustawienia") ? "ustawienia" : "kampanie";

/** Вид запоминается в cookie, чтобы сервер сразу рисовал нужную тему (без мигания). */
const write = (k: string, v: string) => {
  document.cookie = `${k}=${v}; path=/crm; max-age=31536000; samesite=lax`;
};

export function CrmShell({ userName, newLeads, initialTheme, initialPalette, children }: {
  userName: string;
  newLeads: number;
  initialTheme: CrmTheme;
  initialPalette: CrmPalette;
  children: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  const page = pageOf(path);
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [theme, setThemeState] = useState<CrmTheme>(initialTheme);
  const [palette, setPaletteState] = useState<CrmPalette>(initialPalette);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const setTheme = useCallback(
    (next: CrmTheme, btn?: HTMLElement | null) => {
      if (next === theme) return;
      write("crm-theme", next);
      const flip = () => {
        if (rootRef.current) rootRef.current.dataset.theme = next;
        setThemeState(next);
      };
      const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
      if (!doc.startViewTransition || reduce || !btn) return flip();
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      doc
        .startViewTransition(flip)
        .ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
            { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
          );
        })
        .catch(() => {});
    },
    [theme, reduce],
  );
  const setPalette = useCallback((p: CrmPalette) => {
    write("crm-palette", p);
    setPaletteState(p);
  }, []);

  const go = (id: PageId) => router.push(PAGES.find((p) => p.id === id)!.href);
  const title = PAGES.find((p) => p.id === page)!.label;

  return (
    <LookCtx.Provider value={{ theme, palette, setTheme, setPalette, toast }}>
      <MotionConfig reducedMotion="user">
        <div ref={rootRef} data-theme={theme} data-palette={palette} className="cb relative isolate min-h-[100dvh] w-full min-w-0 overflow-x-clip">
          <style>{CRM_STYLE}</style>
          <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>

          {/* док: тёмная пилюля слева на ПК, панель снизу на телефоне */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Nawigacja"
              className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
            >
              {PAGES.map((p) => (
                <button key={p.id} type="button" onClick={() => go(p.id)} aria-current={page === p.id ? "page" : undefined} aria-label={p.label} className="cb-dock-btn">
                  <p.icon size={18} aria-hidden="true" />
                  {p.id === "leady" && newLeads > 0 && (
                    <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">{newLeads}</span>
                  )}
                  <span className="cb-tipr">{p.label}</span>
                </button>
              ))}
              <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />
              <button type="button" onClick={(e) => setTheme(theme === "dark" ? "light" : "dark", e.currentTarget)} aria-label={theme === "dark" ? "Jasny motyw" : "Ciemny motyw"} className="cb-dock-btn">
                <motion.span key={theme} className="inline-flex" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
                  {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                </motion.span>
                <span className="cb-tipr">Motyw</span>
              </button>
              <button type="button" onClick={() => signOut()} aria-label="Wyloguj" className="cb-dock-btn max-lg:hidden">
                <LogOut size={18} aria-hidden="true" />
                <span className="cb-tipr">Wyloguj</span>
              </button>
            </motion.nav>
          </div>

          <div className="relative mx-auto flex w-full max-w-[100rem] flex-col">
            <motion.header
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EXPO }}
            >
              <button type="button" onClick={() => go("kampanie")} className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left" aria-label="Agent w kapeluszu: kampanie">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
                  <HatLogo />
                </span>
                <span className="grid min-w-0 leading-[1.2]">
                  <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">Agent w kapeluszu</b>
                  <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Refinansowanie · CRM</small>
                </span>
              </button>
              <div className="hidden min-w-0 justify-self-center lg:block">
                <PillTabs<PageId> label="Sekcje" value={page} onSelect={go} items={PAGES.map((p) => ({ id: p.id, label: p.label, count: p.id === "leady" ? newLeads : undefined }))} />
              </div>
              <span className="grid h-11 w-11 place-items-center justify-self-end rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]" title={userName}>
                <Avatar name={userName} size={38} />
              </span>
            </motion.header>

            <main className="min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:pb-10 lg:pl-[104px] lg:pr-7">
              <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-6 gap-y-3 max-md:mb-4">
                <RiseTitle key={page} text={title} />
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={page} exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                  {children}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          <div className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]" role="status" aria-live="polite">
            <AnimatePresence>
              {toasts.map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  className="pointer-events-auto flex max-w-[min(400px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.2 } }}
                >
                  {t.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </MotionConfig>
    </LookCtx.Provider>
  );
}

/** Шляпа — знак Агента в шляпе. */
export function HatLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M7 15.5c0-4.6 1.2-8 5-8s5 3.4 5 8z" fill="currentColor" />
      <path d="M2.5 16.2c2.6 1.6 6 2.3 9.5 2.3s6.9-.7 9.5-2.3c-.6-.9-2.3-1.2-4.5-.9-1.4.2-3 .3-5 .3s-3.6-.1-5-.3c-2.2-.3-3.9 0-4.5.9z" fill="currentColor" />
    </svg>
  );
}
