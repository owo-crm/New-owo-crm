import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import {
  createClient, deleteContact, getClient, listClients, saveContact, saveLinks, setArchived, setStage, updateClient, type Who,
} from "@/lib/hub/clients-repository";

let pg: PGlite;
let db: Database;
let who: Who;

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  await createLoginCode(db, "nikon@owoads.com", "123456");
  const login = await verifyLoginCode(db, "nikon@owoads.com", "123456");
  if (login.status !== "ok") throw new Error("login failed");
  who = { userId: login.userId, organizationId: await hubOrganizationId(db) };
});
afterAll(() => pg.close());

const add = (name: string, stage = 0) => createClient(db, who, { name, about: "" }, stage);

describe("OWO Hub: клиенты", () => {
  it("создаёт, меняет и показывает клиента; работающие в конце списка", async () => {
    const live = await add("Aaa działa", 7);
    const id = await add("Barowo");
    expect(await updateClient(db, who, id, { name: "Barowo", about: "Mobilny bar, Gdynia" })).toBe(true);
    const list = await listClients(db, who);
    expect(list.map((c) => c.id)).toEqual([id, live]);
    expect(list[0]).toMatchObject({ about: "Mobilny bar, Gdynia", stage: 0, archived: false, links: [] });
  });

  it("этап: меняется только с ожидаемого, «Cofnij» возвращает и дату", async () => {
    const id = await add("Etap", 2);
    await pg.query("update hub.clients set created_at = now() - interval '9 days', stage_since = now() - interval '5 days' where id = $1", [id]);
    const before = (await getClient(db, who, id))!;
    expect(await setStage(db, who, id, 2, 3)).toBe(3);
    expect(await setStage(db, who, id, 2, 3)).toBeNull();
    const moved = (await getClient(db, who, id))!;
    expect(moved.stage).toBe(3);
    expect(Date.parse(moved.stageSince)).toBeGreaterThan(Date.parse(before.stageSince));
    expect(await setStage(db, who, id, 3, 2, before.stageSince)).toBe(2);
    expect(await getClient(db, who, id)).toEqual(before);
  });

  it("контакты и ссылки: сохраняются, заменяются, удаляются", async () => {
    const id = await add("Kontakty");
    const ola = { name: "Ola", role: "manager", email: "ola@zakwas.pl", phone: "" };
    expect(await saveContact(db, who, id, null, ola)).toBe(true);
    const [contact] = (await getClient(db, who, id))!.contacts;
    expect(await saveContact(db, who, id, contact.id, { ...ola, phone: "+48500100200" })).toBe(true);
    await saveLinks(db, who, id, [
      { kind: "drive", url: "https://drive.google.com/x", label: "" },
      { kind: "site", url: "https://zakwas.pl/", label: "" },
    ]);
    const full = (await getClient(db, who, id))!;
    expect(full.contacts).toEqual([{ ...ola, id: contact.id, phone: "+48500100200" }]);
    expect(full.links.map((l) => l.kind)).toEqual(["site", "drive"]);
    await saveLinks(db, who, id, []);
    expect(await deleteContact(db, who, id, contact.id)).toBe(true);
    expect(await getClient(db, who, id)).toMatchObject({ links: [], contacts: [] });
  });

  it("архив и возврат", async () => {
    const id = await add("Archiwum");
    await setArchived(db, who, id, true);
    expect((await getClient(db, who, id))?.archived).toBe(true);
    await setArchived(db, who, id, false);
    expect((await getClient(db, who, id))?.archived).toBe(false);
  });

  it("база не принимает ссылку не на сайт", async () => {
    const id = await add("Link");
    await expect(saveLinks(db, who, id, [{ kind: "site", url: "javascript:alert(1)", label: "" }])).rejects.toThrow();
  });

  it("ответственный из старых записей ушёл → клиент остаётся", async () => {
    await createLoginCode(db, "artem@owoads.com", "654321");
    const artem = await verifyLoginCode(db, "artem@owoads.com", "654321");
    if (artem.status !== "ok") throw new Error("login failed");
    const id = await createClient(db, who, { name: "Bez opiekuna", about: "" }, 0);
    await pg.query("update hub.clients set owner_id = $2 where id = $1", [id, artem.userId]);
    await pg.query("delete from auth.users where id = $1", [artem.userId]);
    expect(await getClient(db, who, id)).toMatchObject({ name: "Bez opiekuna" });
  });
});

describe("OWO Hub: изоляция клиентов", () => {
  it("человек из другой фирмы ничего не видит и не меняет", async () => {
    const id = await add("Tajny");
    await saveContact(db, who, id, null, { name: "Ola", role: "", email: "", phone: "" });
    await saveLinks(db, who, id, [{ kind: "site", url: "https://a.pl/", label: "" }]);
    const outsider = "00000000-0000-4000-8000-00000000b0b1";
    await createUser(pg, outsider, "Obcy");
    const stranger = { ...who, userId: outsider };
    expect(await listClients(db, stranger)).toEqual([]);
    expect(await getClient(db, stranger, id)).toBeNull();
    expect(await setStage(db, stranger, id, 0, 1)).toBeNull();
    expect(await setArchived(db, stranger, id, true)).toBe(false);
    expect(await saveLinks(db, stranger, id, [])).toBe(false);
    expect(await saveContact(db, stranger, id, null, { name: "X", role: "", email: "", phone: "" })).toBe(false);
    await expect(createClient(db, stranger, { name: "X", about: "" }, 0)).rejects.toThrow();
    for (const table of ["clients", "client_contacts", "client_links"]) {
      expect(await pgAsUser(pg, outsider, async () => (await pg.query(`select * from hub.${table}`)).rows)).toEqual([]);
    }
  });
});
