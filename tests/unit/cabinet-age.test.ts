import { describe, expect, it } from "vitest";
import { ageText, isWaiting } from "@/lib/cabinet/age";

const now = Date.parse("2026-12-14T12:00:00Z");
describe("ageText", () => {
  it("formatuje minuty, godziny i dni", () => {
    expect(ageText("2026-12-14T11:59:30Z", now)).toBe("przed chwilą");
    expect(ageText("2026-12-14T11:15:00Z", now)).toBe("45 min temu");
    expect(ageText("2026-12-14T09:00:00Z", now)).toBe("3 h temu");
    expect(ageText("2026-12-13T08:00:00Z", now)).toBe("wczoraj");
    expect(ageText("2026-12-10T12:00:00Z", now)).toBe("4 dni temu");
  });
  it("czeka na oddzwonienie tylko nowy lead starszy niż 2 h", () => {
    expect(isWaiting("new", "2026-12-14T09:00:00Z", now)).toBe(true);
    expect(isWaiting("new", "2026-12-14T11:00:00Z", now)).toBe(false);
    expect(isWaiting("contacted", "2026-12-14T09:00:00Z", now)).toBe(false);
  });
});
