import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, asUser, type Database } from "@/lib/db/core";
import { hubOrganizationId } from "@/lib/hub/codes";
import { STEPS, type Step } from "@/lib/hub/clients";
import { setStage } from "@/lib/hub/clients-repository";
import { nestTasks } from "@/lib/hub/tasks";
import {
  addTaskComment,
  createOnboarding,
  createTask,
  deleteTask,
  getTask,
  getTaskFeed,
  listBoardTasks,
  listOpenTasks,
  updateTask,
} from "@/lib/hub/tasks-repository";

const NIKON = "00000000-0000-4000-8000-00000000c001";
const IVAN = "00000000-0000-4000-8000-00000000c002";
const OUTSIDER = "00000000-0000-4000-8000-00000000c003";
let pg: PGlite;
let db: Database;
let org: string;
let client: string;
let foreignOrg: string;
let foreignClient: string;

const addClient = async (organizationId: string, name: string) =>
  (
    await pg.query<{ id: string }>("insert into hub.clients (organization_id, name) values ($1, $2) returning id", [
      organizationId,
      name,
    ])
  ).rows[0].id;

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  org = await hubOrganizationId(db);
  for (const id of [NIKON, IVAN, OUTSIDER]) await createUser(pg, id);
  await pg.query("insert into public.memberships (organization_id, user_id, role) values ($1,$2,'owner'),($1,$3,'owner')", [
    org,
    NIKON,
    IVAN,
  ]);
  foreignOrg = (
    await pg.query<{ id: string }>("insert into public.organizations (name, slug) values ('Obca', 'obca-zadania') returning id")
  ).rows[0].id;
  await pg.query("insert into public.memberships (organization_id, user_id, role) values ($1,$2,'owner')", [foreignOrg, OUTSIDER]);
  client = await addClient(org, "Studio Fala");
  foreignClient = await addClient(foreignOrg, "Obcy klient");
});
afterAll(() => pg.close());

describe("задачи Hub", () => {
  it("создаёт, меняет только переданные поля, ставит и снимает done_at", async () => {
    const t = await createTask(db, NIKON, org, {
      title: "  Raport Meta  ",
      clientId: client,
      assigneeId: IVAN,
      dueOn: "2026-12-24",
    });
    expect(t).toMatchObject({ title: "Raport Meta", clientName: "Studio Fala", dueOn: "2026-12-24", status: "todo", doneAt: null });
    const done = await updateTask(db, IVAN, org, t.id, { status: "done" });
    expect(done).toMatchObject({ status: "done", assigneeId: IVAN, dueOn: "2026-12-24" });
    expect(done?.doneAt).toBeTruthy();
    expect((await updateTask(db, IVAN, org, t.id, { status: "todo" }))?.doneAt).toBeNull();
  });

  it("история: кто и что поменял; комментарии считаются", async () => {
    const t = await createTask(db, NIKON, org, { title: "Historia" });
    await updateTask(db, IVAN, org, t.id, { status: "doing", title: "Historia 2" });
    await updateTask(db, NIKON, org, t.id, { dueOn: "2027-01-02" });
    await addTaskComment(db, IVAN, org, t.id, "Zażółć gęślą jaźń 👍");
    const feed = await getTaskFeed(db, NIKON, org, t.id);
    expect(feed.events.map((e) => [e.actorId, e.kind, e.oldValue, e.newValue])).toEqual([
      [NIKON, "created", null, null],
      [IVAN, "status", "todo", "doing"],
      [NIKON, "due", null, "2027-01-02"],
    ]);
    expect(feed.comments).toMatchObject([{ authorId: IVAN, body: "Zażółć gęślą jaźń 👍" }]);
    expect((await getTask(db, NIKON, org, t.id))?.commentCount).toBe(1);
  });

  it("подзадача: клиент от задачи, один уровень, удаляется вместе с задачей", async () => {
    const parent = await createTask(db, NIKON, org, { title: "Kampania", clientId: client });
    const child = await createTask(db, NIKON, org, { title: "Kreacje", parentId: parent.id });
    expect(child.clientId).toBe(client);
    await expect(createTask(db, NIKON, org, { title: "Za głęboko", parentId: child.id })).rejects.toThrow("hub_task_depth");
    await updateTask(db, NIKON, org, parent.id, { clientId: null });
    expect((await getTask(db, NIKON, org, child.id))?.clientId).toBeNull();
    expect((await listOpenTasks(db, NIKON, org)).map((t) => t.id)).not.toContain(child.id);
    expect(await deleteTask(db, NIKON, org, parent.id)).toBe(true);
    expect(await getTask(db, NIKON, org, child.id)).toBeNull();
  });

  it("список: давно закрытые скрыты, закрытая подзадача открытой задачи остаётся", async () => {
    const old = await createTask(db, NIKON, org, { title: "Stare" });
    const parent = await createTask(db, NIKON, org, { title: "Otwarte" });
    const child = await createTask(db, NIKON, org, { title: "Zamknięte dawno", parentId: parent.id });
    for (const id of [old.id, child.id]) {
      await updateTask(db, NIKON, org, id, { status: "done" });
      await pg.query("update hub.tasks set done_at = now() - interval '60 days' where id = $1", [id]);
    }
    const nodes = nestTasks(await listBoardTasks(db, NIKON, org));
    expect(nodes.find((n) => n.id === old.id)).toBeUndefined();
    expect(nodes.find((n) => n.id === parent.id)?.children.map((c) => c.id)).toEqual([child.id]);
  });

  it("онбординг: семь шагов по порядку, повторный запуск ничего не дублирует", async () => {
    const steps = Object.fromEntries(STEPS.map((k) => [k, `Krok ${k}`])) as Record<Step, string>;
    await pg.query("update hub.clients set stage = 2 where id = $1", [client]);
    const input = { clientId: client, title: "Onboarding", steps };
    const first = await createOnboarding(db, NIKON, org, input);
    await updateTask(db, NIKON, org, first.id, { title: "Onboarding zmieniony" });
    const again = await createOnboarding(db, IVAN, org, input);
    expect(again).toMatchObject({ id: first.id, title: "Onboarding zmieniony" });
    const node = nestTasks(await listBoardTasks(db, NIKON, org)).find((n) => n.id === first.id);
    expect(node?.children.map((c) => c.stepKey)).toEqual([...STEPS]);
    // Два этапа клиент уже прошёл: эти шаги сразу закрыты.
    expect(node?.children.map((c) => c.status)).toEqual(["done", "done", "todo", "todo", "todo", "todo", "todo"]);
  });
});

describe("шаги онбординга и этап клиента", () => {
  const steps = Object.fromEntries(STEPS.map((k) => [k, `Krok ${k}`])) as Record<Step, string>;
  /** Клиент на этапе stage вот уже 5 дней, с онбордингом. */
  const start = async (name: string, stage = 0) => {
    const id = await addClient(org, name);
    await pg.query("update hub.clients set stage = $2, created_at = now() - interval '9 days' where id = $1", [id, stage]);
    await pg.query("update hub.clients set stage_since = now() - interval '5 days' where id = $1", [id]);
    await createOnboarding(db, NIKON, org, { clientId: id, title: "Onboarding", steps });
    return id;
  };
  const read = async (id: string) => {
    const c = await pg.query<{ stage: number; days: number }>(
      "select stage, extract(day from now() - stage_since)::int as days from hub.clients where id = $1",
      [id],
    );
    const t = await pg.query<{ n: number }>(
      "select array_position($2::text[], step_key) as n from hub.tasks where client_id = $1 and step_key is not null and status = 'done' order by 1",
      [id, [...STEPS]],
    );
    return { ...c.rows[0], closed: t.rows.map((r) => r.n) };
  };
  const mark = async (id: string, step: Step, status: "done" | "todo" | "doing") => {
    const { rows } = await pg.query<{ id: string }>("select id from hub.tasks where client_id = $1 and step_key = $2", [id, step]);
    await updateTask(db, NIKON, org, rows[0].id, { status });
  };
  const who = { userId: NIKON, organizationId: "" };
  beforeAll(() => void (who.organizationId = org));

  it("закрытый шаг двигает этап, открытый возвращает его вместе с датой", async () => {
    const id = await start("Kolejno", 2);
    await mark(id, "approval", "done");
    expect(await read(id)).toEqual({ stage: 3, days: 0, closed: [1, 2, 3] });
    await mark(id, "approval", "doing");
    expect(await read(id)).toEqual({ stage: 2, days: 5, closed: [1, 2] });
  });

  it("шаг раньше времени ждёт предыдущих и потом считается", async () => {
    const id = await start("Nie po kolei", 2);
    await mark(id, "access", "done");
    expect(await read(id)).toEqual({ stage: 2, days: 5, closed: [1, 2, 4] });
    await mark(id, "approval", "done");
    expect((await read(id)).stage).toBe(4);
    await mark(id, "meeting", "todo");
    expect(await read(id)).toMatchObject({ stage: 0, closed: [2, 3, 4] });
    await mark(id, "meeting", "done");
    expect((await read(id)).stage).toBe(4);
  });

  it("этап со страницы клиента закрывает шаги, «Cofnij» открывает только их", async () => {
    const id = await start("Ze strony", 1);
    await mark(id, "access", "done");
    const since = (await pg.query<{ s: Date }>("select stage_since as s from hub.clients where id = $1", [id])).rows[0].s;
    // 1 → 3, а четвёртый шаг уже закрыт в задачах: клиент сразу на 4.
    expect(await setStage(db, who, id, 1, 3)).toBe(4);
    expect(await read(id)).toEqual({ stage: 4, days: 0, closed: [1, 2, 3, 4] });
    expect(await setStage(db, who, id, 4, 1, since.toISOString())).toBe(1);
    expect(await read(id)).toEqual({ stage: 1, days: 5, closed: [1, 4] });
  });

  it("этап вернули на странице клиента: шаги после него снова открыты", async () => {
    const id = await start("Wstecz", 5);
    expect(await setStage(db, who, id, 5, 2)).toBe(2);
    expect((await read(id)).closed).toEqual([1, 2]);
  });

  it("удалённый шаг не двигает этап и не объявляет рекламу запущенной", async () => {
    const id = await start("Bez kroku", 5);
    await pg.query("delete from hub.tasks where client_id = $1 and step_key in ('offer', 'launch')", [id]);
    await mark(id, "campaign", "done");
    expect((await read(id)).stage).toBe(6);
  });

  it("обычная задача клиента этап не трогает", async () => {
    const id = await start("Zwykłe", 3);
    const t = await createTask(db, NIKON, org, { title: "Raport", clientId: id });
    await updateTask(db, NIKON, org, t.id, { status: "done" });
    expect(await read(id)).toEqual({ stage: 3, days: 5, closed: [1, 2, 3] });
  });

  it("миграция 0077 сводит то, что уже разошлось", async () => {
    const ahead = await start("Etap dalej", 1);
    const behind = await start("Kroki dalej", 1);
    const manual = await addClient(org, "Bez onboardingu");
    await pg.query("update hub.clients set stage = 3 where id = any($1)", [[ahead, manual]]);
    await pg.query("update hub.tasks set status = 'done' where client_id = $1 and step_key in ('offer', 'access')", [behind]);
    const dir = "db/migrations";
    const file = readdirSync(dir).find((f) => f.includes("0077_"))!;
    await pg.exec(readFileSync(`${dir}/${file}`, "utf8"));
    expect(await read(ahead)).toMatchObject({ stage: 3, closed: [1, 2, 3] });
    expect(await read(behind)).toMatchObject({ stage: 2, closed: [1, 2, 4] });
    expect(await read(manual)).toMatchObject({ stage: 3, closed: [] });
  });
});

describe("задачи Hub: изоляция", () => {
  it("чужая фирма не видит, не меняет и не добавляет", async () => {
    const t = await createTask(db, NIKON, org, { title: "Tajne" });
    await addTaskComment(db, NIKON, org, t.id, "tajny komentarz");
    for (const table of ["tasks", "task_comments", "task_events"]) {
      expect((await pgAsUser(pg, OUTSIDER, () => pg.query(`select * from hub.${table}`))).rows).toEqual([]);
    }
    expect(await updateTask(db, OUTSIDER, org, t.id, { title: "x" })).toBeNull();
    expect(await deleteTask(db, OUTSIDER, org, t.id)).toBe(false);
    await expect(createTask(db, OUTSIDER, org, { title: "x" })).rejects.toThrow();
    await expect(addTaskComment(db, OUTSIDER, org, t.id, "x")).rejects.toThrow();
    expect((await getTask(db, NIKON, org, t.id))?.title).toBe("Tajne");
  });

  it("нельзя привязать клиента или исполнителя чужой фирмы", async () => {
    await expect(createTask(db, NIKON, org, { title: "x", clientId: foreignClient })).rejects.toThrow();
    await expect(createTask(db, NIKON, org, { title: "x", assigneeId: OUTSIDER })).rejects.toThrow();
  });

  it("историю нельзя подделать, комментарий только от своего имени", async () => {
    const t = await createTask(db, NIKON, org, { title: "Audyt" });
    await expect(
      asUser(db, NIKON, (tx) =>
        tx.query("insert into hub.task_events (organization_id, task_id, kind) values ($1, $2, 'created')", [org, t.id]),
      ),
    ).rejects.toThrow();
    await expect(
      asUser(db, NIKON, (tx) =>
        tx.query("insert into hub.task_comments (organization_id, task_id, author_id, body) values ($1,$2,$3,'x')", [org, t.id, IVAN]),
      ),
    ).rejects.toThrow();
  });
});
