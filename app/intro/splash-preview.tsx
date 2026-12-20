"use client";

import { useEffect, useState } from "react";
import { OwoSplash } from "@/components/brand/owo-splash";
import type { SplashStep, SplashVariant } from "@/lib/brand/splash-timeline";
import { t, type MessageKey } from "@/lib/i18n";

const STEPS: { step: SplashStep; key: MessageKey }[] = [
  { step: "backdrop", key: "splash.stepBackdrop" },
  { step: "top", key: "splash.stepTop" },
  { step: "bottom", key: "splash.stepBottom" },
  { step: "trace", key: "splash.stepTrace" },
  { step: "draw", key: "splash.stepDraw" },
  { step: "settle", key: "splash.stepSettle" },
  { step: "wordmark", key: "splash.stepWordmark" },
  { step: "exit", key: "splash.stepExit" },
];

type Motion = "auto" | "reduce" | "full";

/** Условный каркас приложения под заставкой: показывает момент, когда открывается интерфейс. */
function AppSkeleton({ phone }: { phone?: boolean }) {
  return (
    <div className="bg-bg absolute inset-0 flex gap-3 p-3" aria-label={t("splash.appPlaceholder")}>
      {!phone && <div className="bg-surface hidden w-1/5 rounded-xl sm:block" />}
      <div className="flex flex-1 flex-col gap-3">
        <div className="bg-surface h-9 rounded-xl" />
        <div className={`grid gap-3 ${phone ? "grid-cols-2" : "grid-cols-4"}`}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="bg-surface h-16 rounded-xl" />
          ))}
        </div>
        <div className="bg-surface flex-1 rounded-xl" />
      </div>
    </div>
  );
}

function Frame({ phone, run, ...props }: { phone?: boolean; run: number } & React.ComponentProps<typeof OwoSplash>) {
  return (
    <div
      className={`border-line relative overflow-hidden border shadow-sm ${
        phone ? "aspect-[9/19.5] w-[min(240px,62vw)] rounded-[28px]" : "aspect-[16/10] w-full max-w-[720px] rounded-xl"
      }`}
    >
      <AppSkeleton phone={phone} />
      <OwoSplash key={run} contained {...props} />
    </div>
  );
}

export function SplashPreview({ solo }: { solo?: SplashVariant }) {
  const [variant, setVariant] = useState<SplashVariant>("short");
  const [speed, setSpeed] = useState(1);
  const [motion, setMotion] = useState<Motion>("auto");
  const [disabled, setDisabled] = useState<SplashStep[]>([]);
  const [run, setRun] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  // Тема задаётся на <html>, как в приложении (cookie owo_theme здесь не трогаем).
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const replay = () => setRun((r) => r + 1);
  const common = { variant, speed, motion, disabled, run };
  const [soloRun, setSoloRun] = useState(0);
  useEffect(() => {
    if (!solo) return;
    // Запуск по команде: window.owoPlay() — чтобы запись видео начиналась точно с первого кадра.
    (window as unknown as { owoPlay: () => void }).owoPlay = () => setSoloRun((r) => r + 1);
  }, [solo]);

  if (solo) {
    return (
      <div className="fixed inset-0">
        <AppSkeleton phone={false} />
        {soloRun > 0 ? <OwoSplash key={soloRun} variant={solo} motion="full" contained /> : <div className="bg-bg absolute inset-0" />}
      </div>
    );
  }

  return (
    <main className="bg-bg text-ink min-h-dvh px-4 py-6 lg:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <h1 className="text-xl font-semibold">{t("splash.title")}</h1>
        <div className="flex flex-wrap items-end gap-4 text-sm">
          <label className="flex flex-col gap-1">
            {t("splash.variant")}
            <select className="border-line bg-surface h-9 rounded-lg border px-2" value={variant} onChange={(e) => { setVariant(e.target.value as SplashVariant); replay(); }}>
              <option value="short">{t("splash.short")}</option>
              <option value="extended">{t("splash.extended")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            {t("splash.speed")} ×{speed.toFixed(2)}
            <input type="range" min={0.25} max={2} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} onPointerUp={replay} />
          </label>
          <label className="flex flex-col gap-1">
            {t("splash.motion")}
            <select className="border-line bg-surface h-9 rounded-lg border px-2" value={motion} onChange={(e) => { setMotion(e.target.value as Motion); replay(); }}>
              <option value="auto">{t("splash.motionAuto")}</option>
              <option value="reduce">{t("splash.motionReduce")}</option>
              <option value="full">{t("splash.motionFull")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            {t("splash.theme")}
            <select className="border-line bg-surface h-9 rounded-lg border px-2" value={theme} onChange={(e) => setTheme(e.target.value as "light" | "dark")}>
              <option value="light">{t("splash.light")}</option>
              <option value="dark">{t("splash.dark")}</option>
            </select>
          </label>
          <button type="button" onClick={replay} className="bg-ink text-bg h-9 rounded-lg px-4 font-medium">
            {t("splash.replay")}
          </button>
        </div>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <legend className="mb-1">{t("splash.steps")}</legend>
          {STEPS.map(({ step, key }) => (
            <label key={step} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={!disabled.includes(step)}
                onChange={(e) => {
                  setDisabled((d) => (e.target.checked ? d.filter((s) => s !== step) : [...d, step]));
                  replay();
                }}
              />
              {t(key)}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-start">
          <Frame {...common} />
          <Frame phone {...common} />
        </div>
      </div>
    </main>
  );
}
