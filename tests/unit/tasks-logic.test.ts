import { describe, expect, it } from "vitest";
import {
  blockingTasks,
  bucketOf,
  dueInDays,
  groupByDay,
  nestTasks,
  taskToTick,
  type TaskRow,
} from "@/lib/tasks/logic";

const row = (o: Partial<TaskRow>): TaskRow => ({
  id: "1",
  lead_id: "l",
  lead_name: "Klient",
  title: "Zadanie",
  due_at: "2026-12-03T12:00:00Z",
  done_at: null,
  assigned_to: null,
  assignee_name: null,
  stage_key: "contacted",
  required: false,
  auto_action: null,
  parent_id: null,
  comment_count: 0,
  ...o,
});

describe("zadania — logika", () => {
  it("dzieli na zaległe / dziś / później według czasu Warszawy", () => {
    expect(bucketOf("2026-11-30T22:30:00Z", "2026-12-01")).toBe("overdue"); // 23:30 CET, jeszcze 30.11
    expect(bucketOf("2026-11-30T23:30:00Z", "2026-12-01")).toBe("today"); // 00:30 CET, już 1.12
    expect(bucketOf("2026-12-02T10:00:00Z", "2026-12-01")).toBe("later");
  });
  it("grupuje po dniach, zaległe na początku, zamknięte pomija", () => {
    const g = groupByDay(
      [
        row({ id: "a", due_at: "2026-12-05T10:00:00Z" }),
        row({ id: "b", due_at: "2026-11-20T10:00:00Z" }),
        row({ id: "c", due_at: "2026-12-05T14:00:00Z" }),
        row({ id: "d", due_at: "2026-12-01T10:00:00Z", done_at: "2026-12-01T11:00:00Z" }),
      ],
      "2026-12-01",
    );
    expect(g.map((x) => x.day)).toEqual(["overdue", "2026-12-05"]);
    expect(g[1].tasks.map((t) => t.id)).toEqual(["a", "c"]);
  });
  it("blokują tylko wymagane otwarte zadania bieżącego etapu", () => {
    const tasks = [
      row({ id: "1", required: true }),
      row({ id: "2", required: true, done_at: "x" }),
      row({ id: "3", required: false }),
      row({ id: "4", required: true, stage_key: "meeting" }),
    ];
    expect(blockingTasks(tasks, "contacted").map((t) => t.id)).toEqual(["1"]);
  });
  it("akcja zamyka najbliższe zadanie tego typu; brak odpowiedzi nie zamyka", () => {
    const tasks = [
      row({ id: "late", auto_action: "call", due_at: "2026-12-04T10:00:00Z" }),
      row({ id: "soon", auto_action: "call", due_at: "2026-12-02T10:00:00Z" }),
      row({ id: "msg", auto_action: "message" }),
    ];
    expect(taskToTick(tasks, "call")?.id).toBe("soon");
    expect(taskToTick(tasks, "call", "no_answer")).toBeNull();
    expect(taskToTick(tasks, "meeting")).toBeNull();
  });
  it("termin za N dni to 17:00 w Warszawie", () => {
    const iso = dueInDays(2, new Date("2026-12-01T09:00:00Z"));
    expect(iso).toBe("2026-12-03T16:00:00.000Z");
    expect(dueInDays(0, new Date("2026-07-01T09:00:00Z"))).toBe("2026-07-01T15:00:00.000Z");
  });
  it("podzadania zagnieżdżają się pod zadaniem nadrzędnym", () => {
    const n = nestTasks([
      row({ id: "p" }),
      row({ id: "c1", parent_id: "p" }),
      row({ id: "c2", parent_id: "p" }),
      row({ id: "q" }),
    ]);
    expect(n.map((x) => [x.id, x.children.length])).toEqual([
      ["p", 2],
      ["q", 0],
    ]);
  });
});
