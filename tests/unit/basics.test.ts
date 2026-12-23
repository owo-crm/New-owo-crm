import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/organizations/slug";
import { t } from "@/lib/i18n";

describe("slugify", () => {
  it.each([
    ["Barowo", "barowo"],
    ["Bar Łódź & Co.", "bar-lodz-co"],
    ["  Żółć Gęślą Jaźń  ", "zolc-gesla-jazn"],
    ["Foto—Video 2027!", "foto-video-2027"],
    ["!!!", "firma"],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("ограничивает длину и не оставляет дефис в конце", () => {
    const slug = slugify("a".repeat(47) + " bbbb");
    expect(slug.length).toBeLessThanOrEqual(48);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("i18n", () => {
  it("подставляет переменные", () => {
    expect(t("leads.page", { page: 3 })).toBe("Strona 3");
  });
});
