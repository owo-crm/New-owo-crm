import { describe, expect, it } from "vitest";
import {
  bucketOf,
  dueTag,
  groupByDue,
  matchesFilter,
  nestTasks,
  newTaskSchema,
  taskPatchSchema,
  warsawToday,
  type HubTask,
} from "@/lib/hub/tasks";

const ME = "me";
const base: HubTask = {
  id: "a",
  clientId: null,
  clientName: null,
  parentId: null,
  title: "T",
  description: "",
  status: "todo",
  priority: "normal",
  dueOn: null,
  assigneeId: null,
  stepKey: null,
  sourceThreadId: null,
  position: 0,
  createdAt: "2026-12-01T10:00:00Z",
  doneAt: null,
  commentCount: 0,
};
const task = (p: Partial<HubTask>): HubTask => ({ ...base, ...p });
// Среда.
const TODAY = "2026-12-23";

describe("сроки задач", () => {
  it("день считается по Варшаве, а не по UTC", () => {
    expect(warsawToday(new Date("2026-12-23T23:30:00Z"))).toBe("2026-12-24");
    expect(warsawToday(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });

  it("группы: неделя заканчивается в воскресенье", () => {
    expect(bucketOf("2026-12-22", TODAY)).toBe("overdue");
    expect(bucketOf(TODAY, TODAY)).toBe("today");
    expect(bucketOf("2026-12-24", TODAY)).toBe("tomorrow");
    expect(bucketOf("2026-12-27", TODAY)).toBe("week");
    expect(bucketOf("2026-12-28", TODAY)).toBe("later");
    expect(bucketOf(null, TODAY)).toBe("none");
    // Из воскресенья понедельник = завтра, вторник уже следующая неделя.
    expect(bucketOf("2026-12-28", "2026-12-27")).toBe("tomorrow");
    expect(bucketOf("2026-12-29", "2026-12-27")).toBe("later");
  });

  it("подписи срока, в том числе через границу года и смену времени", () => {
    expect(dueTag("2026-12-20", TODAY)).toEqual({ kind: "overdue", days: 3 });
    expect(dueTag("2026-12-25", TODAY)).toEqual({ kind: "date", label: "pt." });
    expect(dueTag("2027-01-04", TODAY)).toEqual({ kind: "date", label: "4 sty" });
    expect(dueTag("2026-10-26", "2026-10-24")).toEqual({ kind: "date", label: "pon." });
    expect(dueTag(null, TODAY)).toBeNull();
  });
});

describe("список задач", () => {
  it("срок открытой подзадачи поднимает задачу в нужную группу, закрытой нет", () => {
    const [open] = nestTasks([task({ id: "p" }), task({ id: "c", parentId: "p", dueOn: TODAY })]);
    expect(groupByDue([open], TODAY)[0].bucket).toBe("today");
    const [closed] = nestTasks([task({ id: "p" }), task({ id: "c", parentId: "p", dueOn: TODAY, status: "done" })]);
    expect(groupByDue([closed], TODAY)[0].bucket).toBe("none");
  });

  it("срочные выше, затем по сроку", () => {
    const nodes = nestTasks([
      task({ id: "1", dueOn: "2026-12-26" }),
      task({ id: "2", dueOn: "2026-12-25" }),
      task({ id: "3", dueOn: "2026-12-27", priority: "high" }),
    ]);
    expect(groupByDue(nodes, TODAY)[0].tasks.map((t) => t.id)).toEqual(["3", "2", "1"]);
  });

  it("«Moje» включает задачу с моей открытой подзадачей", () => {
    const f = { view: "mine", client: null, assignee: null } as const;
    const [n] = nestTasks([task({ id: "p", assigneeId: "x" }), task({ id: "c", parentId: "p", assigneeId: ME })]);
    expect(matchesFilter(n, f, ME)).toBe(true);
    expect(matchesFilter({ ...n, children: [{ ...n.children[0], status: "done" }] }, f, ME)).toBe(false);
  });

  it("фильтр клиента и внутренних задач", () => {
    const [n] = nestTasks([task({ clientId: "k" })]);
    expect(matchesFilter(n, { view: "all", client: "k", assignee: null }, ME)).toBe(true);
    expect(matchesFilter(n, { view: "all", client: "internal", assignee: null }, ME)).toBe(false);
    expect(matchesFilter(n, { view: "done", client: "k", assignee: null }, ME)).toBe(false);
  });
});

describe("проверка ввода", () => {
  it("пустое название и несуществующая дата не проходят", () => {
    expect(newTaskSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(newTaskSchema.safeParse({ title: "a", dueOn: "2026-02-31" }).success).toBe(false);
    expect(newTaskSchema.parse({ title: " a " })).toMatchObject({ title: "a", status: "todo", clientId: null });
  });
  it("правка: только известные поля и не пустая", () => {
    expect(taskPatchSchema.safeParse({}).success).toBe(false);
    expect(taskPatchSchema.safeParse({ organizationId: "x" }).success).toBe(false);
    expect(taskPatchSchema.safeParse({ dueOn: null }).success).toBe(true);
  });
});
