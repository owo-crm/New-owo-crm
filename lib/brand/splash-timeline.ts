/**
 * Таймлайн заставки OWO Ads (Geometric Shape Reveal).
 * Каждый шаг — независимый элемент: своё начало, длительность и кривая.
 * Скорость меняется одним множителем, сами шаги можно править по отдельности.
 */

export type SplashVariant = "short" | "extended";

export type SplashStep =
  | "backdrop" // 1. фон
  | "top" // 2. верхний клин въезжает на место
  | "bottom" // 3. нижний клин с противоположной стороны
  | "trace" // 4a. акцентная линия бежит по оси S
  | "draw" // 4b. S-часть прорисовывается
  | "settle" // 5–6. знак собран, лёгкая пружина
  | "wordmark" // только extended: знак уходит влево, проявляется надпись OWO ADS
  | "exit"; // 7. заставка уходит, открывается приложение

export type Phase = { step: SplashStep; start: number; duration: number; easing: string };

export const EASE = {
  out: "cubic-bezier(.16,1,.3,1)",
  inOut: "cubic-bezier(.65,0,.35,1)",
  /** Лёгкое пружинящее перерегулирование для фиксации знака. */
  spring: "cubic-bezier(.34,1.45,.64,1)",
  exit: "cubic-bezier(.7,0,.84,0)",
} as const;

// Базовые значения в миллисекундах. short: сборка знака ≈ 1,1 с; extended: всё ≈ 2,5 с.
const BASE: Record<SplashVariant, Phase[]> = {
  short: [
    { step: "backdrop", start: 0, duration: 160, easing: "linear" },
    { step: "top", start: 60, duration: 460, easing: EASE.out },
    { step: "bottom", start: 160, duration: 460, easing: EASE.out },
    { step: "trace", start: 240, duration: 560, easing: EASE.inOut },
    { step: "draw", start: 280, duration: 560, easing: EASE.inOut },
    { step: "settle", start: 820, duration: 280, easing: EASE.spring },
    { step: "exit", start: 1250, duration: 320, easing: EASE.exit },
  ],
  extended: [
    { step: "backdrop", start: 0, duration: 260, easing: "linear" },
    { step: "top", start: 120, duration: 700, easing: EASE.out },
    { step: "bottom", start: 300, duration: 700, easing: EASE.out },
    { step: "trace", start: 420, duration: 820, easing: EASE.inOut },
    { step: "draw", start: 480, duration: 820, easing: EASE.inOut },
    { step: "settle", start: 1260, duration: 380, easing: EASE.spring },
    { step: "wordmark", start: 1560, duration: 640, easing: EASE.out },
    { step: "exit", start: 2500, duration: 380, easing: EASE.exit },
  ],
};

/** Таймлайн с учётом скорости: speed 2 = в два раза быстрее, 0.5 = в два раза медленнее. */
export function splashTimeline(variant: SplashVariant, speed = 1): Phase[] {
  const k = 1 / Math.min(4, Math.max(0.25, speed || 1));
  return BASE[variant].map((p) => ({
    ...p,
    start: Math.round(p.start * k),
    duration: Math.round(p.duration * k),
  }));
}

/** Момент, когда знак (и надпись в extended) полностью собран и стоит неподвижно. */
export function assembledAt(phases: Phase[]): number {
  return Math.max(...phases.filter((p) => p.step !== "exit").map((p) => p.start + p.duration));
}

/** Полная длительность заставки вместе с уходом. */
export function totalDuration(phases: Phase[]): number {
  return Math.max(...phases.map((p) => p.start + p.duration));
}

export const SPLASH_SEEN_KEY = "owo_splash_seen";

type SessionLike = Pick<Storage, "getItem" | "setItem">;

/**
 * Показывать ли заставку: один раз за запуск (сессию вкладки/приложения),
 * не на каждом переходе. Если хранилище недоступно — не показываем (лучше без заставки, чем повторно).
 */
export function shouldShowSplash(storage: SessionLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(SPLASH_SEEN_KEY)) return false;
    storage.setItem(SPLASH_SEEN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}
