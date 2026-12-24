import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import { seedMailDemo } from "@/lib/hub/poczta/demo";
import { groupReports } from "@/lib/hub/poczta/reports";
import { warsawDay } from "@/lib/hub/poczta/time";
import type { DraftInput } from "@/lib/hub/poczta/types";
import {
  cancelScheduled, deleteDraft, getFile, getThread, listMailClients, listReports, listTemplates, listThreads, mailOverview, markRead,
  saveDraft, saveFile, saveTemplate, sendDraft, updateThread,
} from "@/lib/hub/poczta/repository";

let pg: PGlite;
let db: Database;
let org: string;
let ivan: string;
let nikon: string;

const login = async (email: string) => {
  await createLoginCode(db, email, "123456");
  const r = await verifyLoginCode(db, email, "123456");
  if (r.status !== "ok") throw new Error(r.status);
  return r.userId;
};
const boxId = async (address: string) =>
  (await pg.query<{ id: string }>("select id from hub.mail_boxes where address = $1", [address])).rows[0].id;
const provider = (value: string) => pg.query("update hub.mail_boxes set provider = $1", [value]);
const draft = async (patch: Partial<DraftInput> = {}): Promise<DraftInput> => ({
  id: randomUUID(), threadId: randomUUID(), boxId: await boxId("ivan@owoads.com"), clientId: null,
  recipients: [{ name: "Marta", email: "marta@barowo.example" }], subject: "Test", bodyHtml: "<p>Treść</p>", track: true, fileIds: [],
  ...patch,
});

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  org = await hubOrganizationId(db);
  ivan = await login("ivan@owoads.com");
  nikon = await login("nikon@owoads.com");
  await db.transaction((tx) => seedMailDemo(tx));
});
afterAll(() => pg.close());

describe("Poczta Hub", () => {
  it("папки, счётчики, фильтры и поиск", async () => {
    const all = await listThreads(db, ivan, org, { folder: "wszystkie" });
    expect(all).toHaveLength(15);
    const barowo = all.find((t) => t.clientName === "Barowo")!;
    expect(barowo).toMatchObject({ direction: "in", waiting: true, unread: true, fromName: "Marta Wiśniewska" });
    expect(all.find((t) => t.clientName === "Kwiaciarnia Lila")).toMatchObject({ opened: 3, delivered: true, unread: false });

    const { boxes, counts, templates } = await mailOverview(db, ivan, org);
    expect(boxes.map((b) => b.address)[3]).toBe("kontakt@owoads.com");
    expect(counts).toEqual({ wszystkie: 3, odpowiedz: 3, odbite: 1, zaplanowane: 1, szkice: 0 });
    expect(templates).toBe(5);

    expect(await listThreads(db, ivan, org, { folder: "raporty" })).toHaveLength(11);
    expect(await listThreads(db, ivan, org, { folder: "odbite" })).toHaveLength(1);
    expect(await listThreads(db, ivan, org, { folder: "wyslane" })).toHaveLength(2);
    expect(await listThreads(db, ivan, org, { folder: "wszystkie", filter: "klienci" })).toHaveLength(14);
    expect(await listThreads(db, ivan, org, { folder: "wszystkie", q: "rolki" })).toHaveLength(1);
    expect(await listThreads(db, ivan, org, { folder: "wszystkie", q: "%" })).toHaveLength(0);
    expect(await listThreads(db, ivan, org, { folder: "wszystkie", boxId: await boxId("kontakt@owoads.com") })).toHaveLength(1);
  });

  it("рапорты: получатели, статусы и пропущенная неделя", async () => {
    const people = groupReports(await listReports(db, ivan, org), warsawDay(new Date()));
    const adam = people.find((p) => p.name === "Agent w Kapeluszu")!;
    expect(adam).toMatchObject({ emails: ["adam@agent.example"], count: 6, missing: 1 });
    expect(people.find((p) => p.name === "Studio Fala")).toMatchObject({ count: 3, missing: 0, last: { state: "bounced", kind: "month" } });
  });

  it("прочитано у каждого своё; «не требует ответа» снимается новым письмом", async () => {
    const id = (await listThreads(db, ivan, org, { folder: "odpowiedz", q: "Karolina" }))[0].id;
    await markRead(db, ivan, org, id);
    const unread = async (u: string) => (await listThreads(db, u, org, { folder: "wszystkie" })).find((t) => t.id === id)!.unread;
    expect(await unread(ivan)).toBe(false);
    expect(await unread(nikon)).toBe(true);

    await updateThread(db, ivan, org, id, { closed: true });
    expect(await getThread(db, ivan, org, id)).toMatchObject({ waiting: false, closed: true });
    await pg.query(
      `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_email, body_text, sent_at)
       values ($1, $2, 'in', 'received', 'karolina@pracowniamaj.example', 'Halo?', now() + interval '1 second')`,
      [org, id],
    );
    expect(await getThread(db, ivan, org, id)).toMatchObject({ waiting: true, closed: false });
    expect(await unread(ivan)).toBe(true);

    await updateThread(db, ivan, org, id, { assigneeId: nikon });
    expect((await listThreads(db, ivan, org, { folder: "odpowiedz" })).find((t) => t.id === id)).toMatchObject({ assigneeId: nikon });
    const client = (await listMailClients(db, ivan, org))[0];
    await updateThread(db, ivan, org, id, { clientId: client.id });
    expect(await getThread(db, ivan, org, id)).toMatchObject({ assigneeId: nikon, clientId: client.id });
  });

  it("черновик: автосохранение не плодит копии, HTML чистится, чужой не виден и не правится", async () => {
    const input = await draft({ bodyHtml: "<p>A<script>x</script></p>" });
    expect(await saveDraft(db, ivan, org, input)).toBe(true);
    expect(await saveDraft(db, ivan, org, { ...input, subject: "Nowy temat" })).toBe(true);
    const mine = await listThreads(db, ivan, org, { folder: "szkice" });
    expect(mine.filter((t) => t.id === input.threadId)).toHaveLength(1);
    const thread = (await getThread(db, ivan, org, input.threadId))!;
    expect(thread.subject).toBe("Nowy temat");
    expect(thread.messages[0].bodyHtml).toBe("<p>A</p>");
    expect((await getThread(db, nikon, org, input.threadId))!.messages).toEqual([]);
    expect(await saveDraft(db, nikon, org, input)).toBe(false);
    expect(await deleteDraft(db, nikon, org, input.id)).toBe(false);
    expect(await deleteDraft(db, ivan, org, input.id)).toBe(true);
    expect(await getThread(db, ivan, org, input.threadId)).toBeNull();
  });

  it("без подключённого сервиса ничего не «отправляется»", async () => {
    await provider("none");
    const input = await draft();
    expect(await sendDraft(db, ivan, org, input)).toBe("not_connected");
    expect(await sendDraft(db, ivan, org, input, "2027-01-01T07:00:00Z")).toBe("not_connected");
    expect((await getThread(db, ivan, org, input.threadId))!.messages[0].status).toBe("draft");
    await provider("demo");
    expect(await sendDraft(db, ivan, org, input, "2027-01-01T07:00:00Z")).toBe("scheduled");
    await cancelScheduled(db, nikon, org, input.id);
    expect(await sendDraft(db, nikon, org, input)).toBe("sent");
    // Отправленное уже не меняется.
    expect(await saveDraft(db, nikon, org, { ...input, subject: "x" })).toBe(false);
    const sent = (await getThread(db, ivan, org, input.threadId))!.messages[0];
    expect(sent).toMatchObject({ status: "sent", subject: "Test" });
    expect(sent.events.map((e) => e.type)).toEqual(["sent"]);
  });

  it("файлы: прикрепляются к черновику и убираются", async () => {
    const file = (await saveFile(db, ivan, org, { name: "oferta.pdf", mime: "application/pdf", content: new Uint8Array([1, 2, 3]) }))!;
    const input = await draft({ fileIds: [file.id] });
    await saveDraft(db, ivan, org, input);
    expect((await getThread(db, ivan, org, input.threadId))!.messages[0].files).toEqual([
      { id: file.id, name: "oferta.pdf", mime: "application/pdf", size: 3 },
    ]);
    expect([...(await getFile(db, nikon, org, file.id))!.content]).toEqual([1, 2, 3]);
    await saveDraft(db, ivan, org, { ...input, fileIds: [] });
    expect(await getFile(db, ivan, org, file.id)).toBeNull();
  });

  it("шаблоны сохраняются и правятся", async () => {
    const base = { name: "Test", category: "other" as const, subject: "{firma}", bodyHtml: "<p>a</p>" };
    const { id } = (await saveTemplate(db, ivan, org, { id: null, ...base }))!;
    await saveTemplate(db, nikon, org, { id, ...base, name: "Test 2" });
    expect((await listTemplates(db, ivan, org)).find((x) => x.id === id)?.name).toBe("Test 2");
  });

  it("посторонний не видит почту", async () => {
    const outsider = "00000000-0000-4000-8000-00000000b0c0";
    await createUser(pg, outsider, "Obcy");
    for (const table of ["mail_boxes", "mail_templates", "mail_threads", "mail_messages", "mail_reads", "mail_events", "mail_files"]) {
      const rows = await pgAsUser(pg, outsider, async () => (await pg.query(`select 1 from hub.${table}`)).rows);
      expect(rows, table).toEqual([]);
    }
    await expect(saveDraft(db, outsider, org, await draft())).rejects.toThrow();
  });
});
