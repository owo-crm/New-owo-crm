import { describe, expect, it } from "vitest";
import { addDays, addMonths, monthGrid } from "@/lib/hub/calendar";

describe("OWO Hub: календарь", () => {
  it("дни и месяцы, включая конец месяца и смену года", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2027-01-15", -1)).toBe("2026-12-15");
  });
  it("сетка начинается с понедельника", () => {
    const grid = monthGrid("2026-12-23");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
    expect(grid[1]).toBe("2026-12-01");
    expect(monthGrid("2027-02-10")[0]).toBe("2027-02-01");
    expect(monthGrid("2026-11-10")[0]).toBe("2026-10-26");
  });
});
