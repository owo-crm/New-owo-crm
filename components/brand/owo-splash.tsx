"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  LOGO_VIEWBOX,
  MARK_BOTTOM,
  MARK_S,
  MARK_S_SPINE,
  MARK_TOP,
  WORDMARK,
} from "@/lib/brand/owo-mark";
import { splashTimeline, totalDuration, type Phase, type SplashStep, type SplashVariant } from "@/lib/brand/splash-timeline";

/**
 * Заставка OWO Ads: Geometric Shape Reveal.
 * Знак собирается из трёх исходных частей логотипа (контуры не меняются):
 * верхний клин и нижний клин въезжают вдоль своих диагональных срезов навстречу друг другу,
 * S-часть прорисовывается маской по своей оси, акцентная линия задаёт движение, затем лёгкая пружина.
 * Анимируются только transform / opacity / stroke-dashoffset через Web Animations API (60 FPS).
 */

type Motion = "auto" | "reduce" | "full";

export type OwoSplashProps = {
  variant?: SplashVariant;
  /** Множитель скорости: 1 — номинал, 2 — вдвое быстрее. */
  speed?: number;
  /** Отключить отдельные шаги (для предпросмотра и настройки). */
  disabled?: SplashStep[];
  /** auto — как в системе (prefers-reduced-motion), reduce / full — принудительно. */
  motion?: Motion;
  /** Вызывается, когда заставка ушла и интерфейс открыт. */
  onDone?: () => void;
  /** Положение «в окне» (для предпросмотра) вместо полноэкранного слоя. */
  contained?: boolean;
};

// Смещение клина вдоль его диагонального среза (в единицах логотипа).
const SLIDE = 74;
const CUT = { x: -0.86, y: 0.51 };
// Знак в центре: сдвиг от его места в полном логотипе к центру рамки.
const CENTER_SHIFT = LOGO_VIEWBOX.w / 2 - 95;

function prefersReduced(motion: Motion) {
  if (motion !== "auto") return motion === "reduce";
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function OwoSplash({ variant = "short", speed = 1, disabled = [], motion = "auto", onDone, contained }: OwoSplashProps) {
  const root = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [gone, setGone] = useState(false);
  const extended = variant === "extended";
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  const disabledKey = disabled.join(",");

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = <T extends Element>(name: string) => el.querySelector<T>(`[data-part="${name}"]`)!;
    const parts = {
      overlay: el,
      backdrop: q<HTMLElement>("backdrop"),
      top: q<SVGGElement>("top"),
      bottom: q<SVGGElement>("bottom"),
      draw: q<SVGPathElement>("draw"),
      trace: q<SVGPathElement>("trace"),
      settle: q<SVGGElement>("settle"),
      place: q<SVGGElement>("place"),
      word: q<SVGGElement>("word"),
      wordClip: q<SVGRectElement>("word-clip"),
    };
    const off = new Set(disabledKey ? (disabledKey.split(",") as SplashStep[]) : []);
    const running: Animation[] = [];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setGone(true);
      doneRef.current?.();
    };

    // Уменьшенное движение: знак сразу на месте, короткое растворение без перемещений.
    if (prefersReduced(motion)) {
      parts.draw.style.strokeDashoffset = "0";
      parts.trace.style.opacity = "0";
      if (extended) {
        parts.place.style.transform = "translateX(0px)";
        parts.word.style.opacity = "1";
        parts.wordClip.style.transform = "scaleX(1)";
      }
      const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 600, fill: "forwards" });
      a.onfinish = finish;
      running.push(a);
      return () => running.forEach((x) => x.cancel());
    }

    const phases = splashTimeline(variant, speed);
    const at = (step: SplashStep): Phase | undefined => phases.find((p) => p.step === step);
    const play = (step: SplashStep, target: Element, frames: Keyframe[], extra?: KeyframeAnimationOptions) => {
      const p = at(step);
      if (!p) return;
      const instant = off.has(step);
      const a = target.animate(frames, {
        duration: instant ? 1 : p.duration,
        delay: instant ? 0 : p.start,
        easing: p.easing,
        fill: "both",
        ...extra,
      });
      running.push(a);
      return a;
    };

    play("backdrop", parts.backdrop, [{ opacity: 0 }, { opacity: 1 }]);
    play("top", parts.top, [
      { transform: `translate(${CUT.x * SLIDE}px, ${CUT.y * SLIDE}px)`, opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transform: "translate(0px, 0px)", opacity: 1 },
    ]);
    play("bottom", parts.bottom, [
      { transform: `translate(${CUT.x * SLIDE}px, ${-CUT.y * SLIDE}px)`, opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transform: "translate(0px, 0px)", opacity: 1 },
    ]);
    play("draw", parts.draw, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }]);
    if (!off.has("trace")) {
      play("trace", parts.trace, [
        { strokeDashoffset: 0.24, opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.75 },
        { strokeDashoffset: -1, opacity: 0 },
      ]);
    } else parts.trace.style.opacity = "0";
    play("settle", parts.settle, [{ transform: "scale(0.94)" }, { transform: "scale(1)" }]);
    if (extended) {
      play("wordmark", parts.place, [{ transform: `translateX(${CENTER_SHIFT}px)` }, { transform: "translateX(0px)" }]);
      play("wordmark", parts.wordClip, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { delay: (at("wordmark")?.start ?? 0) + 80 });
      play("wordmark", parts.word, [{ opacity: 0, transform: "translateX(-18px)" }, { opacity: 1, transform: "translateX(0px)" }]);
    }
    const exit = play("exit", parts.overlay, [{ opacity: 1 }, { opacity: 0 }]);
    const svg = el.querySelector("svg");
    if (svg) play("exit", svg, [{ transform: "scale(1)" }, { transform: "scale(0.96)" }]);

    const timer = window.setTimeout(finish, totalDuration(phases) + 50);
    if (exit) exit.onfinish = finish;
    return () => {
      window.clearTimeout(timer);
      running.forEach((x) => x.cancel());
    };
  }, [variant, speed, motion, extended, disabledKey]);

  if (gone) return null;

  return (
    <div
      ref={root}
      role="presentation"
      aria-hidden="true"
      className={`${contained ? "absolute" : "fixed"} inset-0 z-[100] grid place-items-center overflow-hidden bg-bg text-ink`}
    >
      {/* Минималистичный фон: мягкое пятно акцентного цвета в палитре приложения. */}
      <div
        data-part="backdrop"
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: 0,
          background:
            "radial-gradient(60% 45% at 50% 50%, color-mix(in oklab, var(--accent) 9%, transparent), transparent 70%)",
        }}
      />
      <svg
        viewBox={`${LOGO_VIEWBOX.x} ${LOGO_VIEWBOX.y} ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}`}
        className="relative h-[clamp(84px,15vmin,132px)] w-auto overflow-visible"
        style={{ willChange: "transform" }}
      >
        <defs>
          <mask id={`owo-s-${uid}`} maskUnits="userSpaceOnUse" x="80" y="300" width="320" height="400">
            <path
              data-part="draw"
              d={MARK_S_SPINE}
              pathLength={1}
              fill="none"
              stroke="#fff"
              strokeWidth={124}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="1 1"
              style={{ strokeDashoffset: 1 }}
            />
          </mask>
          <clipPath id={`owo-w-${uid}`}>
            <rect
              data-part="word-clip"
              x={330}
              y={340}
              width={560}
              height={320}
              style={{ transformBox: "fill-box", transformOrigin: "left center", transform: extended ? "scaleX(0)" : "scaleX(1)" }}
            />
          </clipPath>
        </defs>
        <g data-part="place" style={{ transform: `translateX(${CENTER_SHIFT}px)` }}>
          <g data-part="settle" style={{ transformBox: "fill-box", transformOrigin: "center", transform: "scale(0.94)" }} fill="currentColor">
            <g data-part="top" style={{ opacity: 0 }}>
              <path d={MARK_TOP} />
            </g>
            <g data-part="bottom" style={{ opacity: 0 }}>
              <path d={MARK_BOTTOM} />
            </g>
            <path d={MARK_S} fillRule="evenodd" mask={`url(#owo-s-${uid})`} />
            <path
              data-part="trace"
              d={MARK_S_SPINE}
              pathLength={1}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="0.24 1.5"
              style={{ opacity: 0 }}
            />
          </g>
        </g>
        {extended ? (
          <g data-part="word" clipPath={`url(#owo-w-${uid})`} style={{ opacity: 0 }}>
            <path d={WORDMARK} fill="currentColor" fillRule="evenodd" />
          </g>
        ) : (
          <g data-part="word" style={{ display: "none" }}>
            <rect />
          </g>
        )}
      </svg>
    </div>
  );
}
