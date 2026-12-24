import { describe, expect, it } from "vitest";
import type { HubClient } from "@/lib/hub/clients";
import type { MailBox, ThreadRow } from "@/lib/hub/poczta/types";
import { nestTasks, type HubTask } from "@/lib/hub/tasks";
import { MAIL_LIMIT, STUCK_DAYS, doneToday, dueTasks, stuckClients, waitingMail } from "@/lib/hub/today";

const ME = "me";
const TODAY = "2026-12-24";

const task = (id: string, p: Partial<HubTask>): HubTask => ({
  id, clientId: null, clientName: null, parentId: null, title: id, description: "", status: "todo", priority: "normal", dueOn: null,
  assigneeId: ME, stepKey: null, sourceThreadId: null, position: 0, createdAt: "2026-12-01T10:00:00Z", doneAt: null, commentCount: 0, ...p,
});
const ids = (groups: ReturnType<typeof dueTasks>) => groups.map((g) => [g.bucket, g.tasks.map((t) => t.id)]);

describe("«Dziś»: задачи", () => {
  const nodes = nestTasks([
    task("wczoraj", { dueOn: "2026-12-23" }),
    task("dzis", { dueOn: TODAY }),
    task("jutro", { dueOn: "2026-12-25" }),
    task("bez", {}),
    task("ivana", { dueOn: TODAY, assigneeId: "ivan" }),
    task("duze", { assigneeId: "ivan" }),
    task("krok", { parentId: "duze", dueOn: TODAY }),
    task("zamkniete", { status: "done", dueOn: TODAY, doneAt: "2026-12-24T08:00:00Z" }),
    task("nocne", { status: "done", doneAt: "2026-12-23T23:30:00Z" }),
    task("dawne", { status: "done", doneAt: "2026-12-23T12:00:00Z" }),
  ]);
  it("мои: просроченные и на сегодня, в том числе по моей подзадаче", () => {
    expect(ids(dueTasks(nodes, "mine", ME, TODAY))).toEqual([["overdue", ["wczoraj"]], ["today", ["dzis", "duze"]]]);
  });
  it("команда: видно и чужие", () => {
    expect(dueTasks(nodes, "team", ME, TODAY)[1].tasks.map((t) => t.id).sort()).toEqual(["duze", "dzis", "ivana"]);
  });
  it("закрытые сегодня считаются по Варшаве", () => {
    expect(doneToday(nodes, "mine", ME, TODAY)).toBe(2);
    expect(doneToday(nodes, "mine", "ivan", TODAY)).toBe(0);
  });
});

describe("«Dziś»: письма", () => {
  const box = (id: string, address: string, kind: MailBox["kind"]) => ({ id, address, kind }) as MailBox;
  const boxes = [box("n", "nikon@owoads.com", "personal"), box("i", "ivan@owoads.com", "personal"), box("k", "kontakt@owoads.com", "shared")];
  const mail = (id: string, boxId: string, day: number, p: Partial<ThreadRow> = {}) =>
    ({ id, boxId, clientId: null, assigneeId: null, waiting: true, at: `2026-12-${day}T09:00:00Z`, ...p }) as ThreadRow;
  const me = { userId: ME, email: "nikon@owoads.com" };
  const list = (rows: ThreadRow[], scope: "mine" | "team") => waitingMail(rows, boxes, scope, me).rows.map((r) => r.id);

  it("мои: свой ящик, общие и взятые мной; взятое другим не моё", () => {
    const rows = [
      mail("moj", "n", 20), mail("ivana", "i", 21), mail("wspolny", "k", 22),
      mail("wzialem", "i", 23, { assigneeId: ME }), mail("oddany", "k", 24, { assigneeId: "ivan" }),
    ];
    expect(list(rows, "mine").sort()).toEqual(["moj", "wspolny", "wzialem"]);
    expect(list(rows, "team")).toHaveLength(5);
  });
  it("сначала клиенты, кто дольше ждёт; потом остальные, новые сверху", () => {
    const rows = [mail("a", "n", 20), mail("b", "n", 22), mail("c", "n", 23, { clientId: "x" }), mail("d", "n", 21, { clientId: "y" })];
    expect(list(rows, "mine")).toEqual(["d", "c", "b", "a"]);
  });
  it("показывает первые, но считает все; отвеченные не попадают", () => {
    const rows = [...Array.from({ length: MAIL_LIMIT + 3 }, (_, i) => mail(`${i}`, "n", 10 + i)), mail("odp", "n", 24, { waiting: false })];
    const res = waitingMail(rows, boxes, "mine", me);
    expect([res.rows.length, res.total]).toEqual([MAIL_LIMIT, MAIL_LIMIT + 3]);
  });
});

describe("«Dziś»: застрявшие клиенты", () => {
  const now = new Date("2026-12-24T09:00:00Z");
  const client = (id: string, days: number, p: Partial<HubClient> = {}) =>
    ({
      id, name: id, about: "", stage: 2, archived: false, links: [],
      stageSince: new Date(now.getTime() - days * 86_400_000).toISOString(), ...p,
    }) as HubClient;
  it("порог в днях, дольше стоит — выше; запущенные и архив не считаются", () => {
    const list = [
      client("swiezy", STUCK_DAYS - 1), client("prog", STUCK_DAYS), client("dawno", 30),
      client("dziala", 90, { stage: 7 }), client("archiwum", 90, { archived: true }),
    ];
    expect(stuckClients(list, now).map((x) => [x.client.id, x.days])).toEqual([["dawno", 30], ["prog", STUCK_DAYS]]);
  });
});
