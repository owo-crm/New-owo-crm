import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUB_PALETTES, parseLook } from "@/lib/hub/look";

describe("OWO Hub: вид", () => {
  it("без cookie или с чужим значением: тёмная тема, палитра adam", () => {
    expect(parseLook(undefined, undefined)).toEqual({ theme: "dark", palette: "adam" });
    expect(parseLook("x", "neon")).toEqual({ theme: "dark", palette: "adam" });
    expect(parseLook("light", "sage")).toEqual({ theme: "light", palette: "sage" });
  });

  it("у каждой палитры в hub.css есть светлая и тёмная тема (pastel задаёт основу)", () => {
    const css = readFileSync("app/(hub)/hub.css", "utf8");
    expect(css).toContain("html:root:has(.hub) {");
    expect(css).toContain('html:root:has(.hub[data-theme="dark"]) {');
    for (const p of HUB_PALETTES.filter((x) => x !== "pastel")) {
      expect(css).toContain(`html:root:has(.hub[data-palette="${p}"]) {`);
      expect(css).toContain(`html:root:has(.hub[data-palette="${p}"][data-theme="dark"]) {`);
    }
  });
});
