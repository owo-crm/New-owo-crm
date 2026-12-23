"use client";

import { PALETTE_COOKIE, THEME_COOKIE, type HubPalette, type HubTheme } from "@/lib/hub/look";

const root = () => document.querySelector<HTMLElement>(".hub");
const remember = (key: string, value: string) => {
  document.cookie = `${key}=${value}; path=/; max-age=31536000; samesite=lax`;
};

export const currentTheme = (): HubTheme => (root()?.dataset.theme === "light" ? "light" : "dark");

/** Меняет тему: новая раскрывается кругом от нажатой кнопки, как в CRM Адама. */
export function setHubTheme(next: HubTheme, from?: HTMLElement) {
  remember(THEME_COOKIE, next);
  const swap = () => {
    const el = root();
    if (el) el.dataset.theme = next;
  };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!from || still || !document.startViewTransition) return swap();
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(swap)
    .ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {}); // переход прервали (быстрый второй клик): тема всё равно сменилась
}

export function setHubPalette(next: HubPalette) {
  remember(PALETTE_COOKIE, next);
  const el = root();
  if (el) el.dataset.palette = next;
}

/** Подписка на смену темы для useSyncExternalStore. */
export function watchTheme(onChange: () => void) {
  const el = root();
  if (!el) return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
