import { describe, expect, it } from "vitest";
import { assembledAt, shouldShowSplash, splashTimeline, totalDuration, SPLASH_SEEN_KEY } from "@/lib/brand/splash-timeline";
import { MARK_BOTTOM, MARK_S, MARK_TOP, WORDMARK } from "@/lib/brand/owo-mark";

describe("splash timeline", () => {
  it("short: знак собран за 1–1,2 с", () => {
    const at = assembledAt(splashTimeline("short"));
    expect(at).toBeGreaterThanOrEqual(1000);
    expect(at).toBeLessThanOrEqual(1200);
  });

  it("extended: около 2,5 с до ухода заставки", () => {
    const p = splashTimeline("extended");
    expect(p.find((x) => x.step === "exit")?.start).toBe(2500);
    expect(p.some((x) => x.step === "wordmark")).toBe(true);
  });

  it("скорость масштабирует все шаги", () => {
    const base = totalDuration(splashTimeline("short"));
    expect(totalDuration(splashTimeline("short", 2))).toBeCloseTo(base / 2, -1);
    expect(totalDuration(splashTimeline("short", 0.5))).toBeCloseTo(base * 2, -1);
    expect(totalDuration(splashTimeline("short", 0))).toBe(base);
  });

  it("верхний клин раньше нижнего, сборка раньше пружины", () => {
    const p = splashTimeline("short");
    const s = (n: string) => p.find((x) => x.step === n)!.start;
    expect(s("top")).toBeLessThan(s("bottom"));
    expect(s("draw")).toBeLessThan(s("settle"));
  });
});

describe("shouldShowSplash", () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  };
  it("показывается один раз за сессию", () => {
    const s = store();
    expect(shouldShowSplash(s)).toBe(true);
    expect(s.m.get(SPLASH_SEEN_KEY)).toBe("1");
    expect(shouldShowSplash(s)).toBe(false);
  });
  it("без хранилища или при ошибке не показывается", () => {
    expect(shouldShowSplash(null)).toBe(false);
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
    expect(shouldShowSplash(broken)).toBe(false);
  });
});

describe("части знака", () => {
  it("взяты из исходного логотипа без изменений", async () => {
    const { readFileSync } = await import("node:fs");
    const svg = readFileSync("docs/brand/logo/owo_logo_black.svg", "utf8");
    for (const part of [MARK_TOP, MARK_S, MARK_BOTTOM]) expect(svg).toContain(part.slice(0, 60));
    expect(WORDMARK.length).toBeGreaterThan(1000);
  });
});
