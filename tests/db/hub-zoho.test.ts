import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import { connectZoho, disconnectBox } from "@/lib/hub/poczta/connection";
import { deliver, runMailQueue } from "@/lib/hub/poczta/delivery";
import { cancelScheduled, getThread, listThreads, mailOverview, saveFile, sendDraft } from "@/lib/hub/poczta/repository";
import { syncZoho } from "@/lib/hub/poczta/sync";
import { syncSystemMail } from "@/lib/hub/poczta/system";
import type { DraftInput } from "@/lib/hub/poczta/types";

/** Заглушка Zoho: те же адреса и формы ответов, что в документации. Настоящих запросов и писем нет. */
type Mail = {
  id: string; thread: string; folder: "10" | "20"; from: string; sender?: string; to: string; subject: string; html: string; time: number;
  read?: boolean; file?: { name: string; body: string };
};
const NOW = Date.now();
const minutes = (n: number) => NOW + n * 60_000;
const zoho = {
  mails: [] as Mail[],
  sent: [] as { path: string; body: Record<string, unknown> }[],
  uploads: [] as string[],
  revoked: 0,
  refreshes: 0,
  send: "ok" as "ok" | "reject" | "drop" | "down",
  grant: "ok" as "ok" | "revoked",
  addresses: ["nikon@owoads.com", "kontakt@owoads.com"],
};
const ok = (data: unknown) => Response.json({ status: { code: 200, description: "success" }, data });
const request = (async (input: string, init: RequestInit = {}) => {
  const url = new URL(input);
  if (url.hostname === "accounts.zoho.eu") {
    if (url.pathname.endsWith("/revoke")) {
      zoho.revoked++;
      return Response.json({ status: "success" });
    }
    const body = init.body as URLSearchParams;
    if (body.get("grant_type") === "refresh_token") {
      zoho.refreshes++;
      if (zoho.grant === "revoked") return Response.json({ error: "invalid_code" });
      return Response.json({ access_token: "a2", expires_in: 3600 });
    }
    return Response.json({ access_token: "a1", refresh_token: "r1", expires_in: 3600 });
  }
  if (url.hostname !== "mail.zoho.eu") throw new Error(`лишний запрос: ${input}`);
  const path = url.pathname.replace("/api/accounts", "");
  if (init.method === "POST" && path.endsWith("/attachments")) {
    zoho.uploads.push(url.searchParams.get("fileName")!);
    return ok({ storeName: "s", attachmentName: url.searchParams.get("fileName"), attachmentPath: "/p", ...(url.searchParams.get("isInline") === "true" && { url: "/zm/Image?a=1&b=2" }) });
  }
  if (init.method === "POST") {
    if (zoho.send === "reject") return Response.json({ status: { code: 400 }, data: {} }, { status: 400 });
    if (zoho.send === "down") return new Response("", { status: 429 });
    zoho.sent.push({ path, body: JSON.parse(String(init.body)) });
    if (zoho.send === "drop") throw new TypeError("terminated");
    return ok({});
  }
  if (path === "") return ok([{ accountId: "777", primaryEmailAddress: zoho.addresses[0], emailAddress: zoho.addresses.map((a) => ({ mailId: a })), sendMailDetails: zoho.addresses.map((a) => ({ fromAddress: a, status: true })) }]);
  if (path === "/777/folders") return ok([{ folderId: "10", folderType: "Inbox", path: "/Inbox" }, { folderId: "20", folderType: "Sent", path: "/Sent" }]);
  if (path === "/777/messages/view") {
    const list = zoho.mails.filter((m) => m.folder === url.searchParams.get("folderId")).sort((a, b) => b.time - a.time);
    const start = Number(url.searchParams.get("start")) - 1;
    return ok(list.slice(start, start + Number(url.searchParams.get("limit"))).map((m) => ({
      messageId: m.id, threadId: m.thread, subject: m.subject, sender: m.sender ?? m.from, fromAddress: m.from, toAddress: `&lt;${m.to}&gt;`,
      ccAddress: "Not Provided", receivedTime: String(m.time), sentDateInGMT: String(m.time), status: m.read ? "1" : "0", hasAttachment: m.file ? "1" : "0", hasInline: "false",
    })));
  }
  const [, id, rest] = /\/messages\/(\d+)\/(.+)$/.exec(path)!;
  const mail = zoho.mails.find((m) => m.id === id)!;
  if (rest === "content") return mail.html === "!" ? Response.json({ status: { code: 404 } }, { status: 404 }) : ok({ messageId: id, content: mail.html });
  if (rest === "attachmentinfo") return ok({ attachments: [{ attachmentId: "5", attachmentName: mail.file!.name, attachmentSize: mail.file!.body.length }] });
  return new Response(mail.file!.body);
}) as unknown as typeof fetch;

const env = { ZOHO_CLIENT_ID: "id", ZOHO_CLIENT_SECRET: "secret" };
let pg: PGlite;
let db: Database;
let org: string;
let nikon: string;
let ivan: string;
const login = async (email: string) => {
  await createLoginCode(db, email, "123456");
  const r = await verifyLoginCode(db, email, "123456");
  if (r.status !== "ok") throw new Error(r.status);
  return r.userId;
};
const boxId = async (address: string) => (await pg.query<{ id: string }>("select id from hub.mail_boxes where address = $1", [address])).rows[0].id;
const connect = async (address: string, userId = nikon, email = "nikon@owoads.com") =>
  connectZoho(db, env, { organizationId: org, userId, email, boxId: await boxId(address), code: "c", region: "eu", redirectUri: "https://x/cb" }, request);
const sync = async () => {
  await pg.query("update hub.mail_connections set next_sync_at = now() - interval '1 second'");
  await syncZoho(db, env, request);
};
const draft = async (patch: Partial<DraftInput> = {}): Promise<DraftInput> => ({
  id: randomUUID(), threadId: randomUUID(), boxId: await boxId("nikon@owoads.com"), clientId: null,
  recipients: [{ name: "Marta", email: "marta@barowo.example" }], subject: "Oferta", bodyHtml: "<p>Cześć Marto,</p><p>Treść</p>", track: false, fileIds: [], ...patch,
});
const message = async (id: string) =>
  (await pg.query<{ status: string; send_error: string; external_id: string | null; sending_at: string | null }>(
    "select status, send_error, external_id, sending_at from hub.mail_messages where id = $1", [id])).rows[0];
const count = async () => (await pg.query<{ n: number }>("select count(*)::int as n from hub.mail_messages")).rows[0].n;

beforeAll(async () => {
  vi.stubEnv("MAIL_SECRET_KEY", Buffer.alloc(32, 7).toString("base64"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  org = await hubOrganizationId(db);
  nikon = await login("nikon@owoads.com");
  ivan = await login("ivan@owoads.com");
  const { rows } = await pg.query<{ id: string }>("insert into hub.clients (organization_id, name) values ($1, 'Barowo') returning id", [org]);
  await pg.query("insert into hub.client_contacts (organization_id, client_id, name, email) values ($1, $2, 'Marta', 'marta@barowo.example')", [org, rows[0].id]);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await pg.close();
});
beforeEach(() => Object.assign(zoho, { send: "ok", grant: "ok", sent: [], uploads: [] }));

describe("Zoho: подключение и приём", () => {
  it("чужой личный ящик не подключить, не тот аккаунт отклоняется", async () => {
    expect(await connect("ivan@owoads.com")).toEqual({ status: "forbidden" });
    zoho.addresses = ["prywatny@zoho.example"];
    expect(await connect("nikon@owoads.com")).toEqual({ status: "mismatch", login: "prywatny@zoho.example" });
    expect(zoho.revoked).toBe(1);
    zoho.addresses = ["nikon@owoads.com", "kontakt@owoads.com"];
    expect((await pg.query("select 1 from hub.mail_connections")).rows).toHaveLength(0);
  });

  it("подключает свой и общий ящик, токен зашифрован и закрыт для пользователей", async () => {
    expect(await connect("nikon@owoads.com")).toEqual({ status: "ok", login: "nikon@owoads.com" });
    const { boxes } = await mailOverview(db, ivan, org);
    expect(boxes.filter((b) => b.provider === "zoho").map((b) => b.address)).toEqual(["nikon@owoads.com", "kontakt@owoads.com"]);
    const { rows } = await pg.query<{ refresh_token_enc: string }>("select refresh_token_enc from hub.mail_connections");
    expect(rows[0].refresh_token_enc).toMatch(/^v1:/);
    await expect(pgAsUser(pg, nikon, () => pg.query("select * from hub.mail_connections"))).rejects.toThrow(/permission denied/);
  });

  it("загружает письма, ветки, файлы и клиента, второй раз ничего не дублирует", async () => {
    zoho.mails = [
      { id: "1", thread: "1", folder: "10", from: "marta@barowo.example", sender: "Marta Wiśniewska", to: "nikon@owoads.com", subject: "Pytanie", html: "<div>Dzień dobry</div>", time: minutes(-300), file: { name: "a.pdf", body: "%PDF" } },
      { id: "2", thread: "1", folder: "20", from: "nikon@owoads.com", to: "marta@barowo.example", subject: "Re: Pytanie", html: "<p>Odpowiedź</p>", time: minutes(-200), read: true },
      { id: "3", thread: "3", folder: "10", from: "ktos@obcy.example", to: "kontakt@owoads.com", subject: "Zapytanie", html: "!", time: minutes(-100), read: true },
      { id: "4", thread: "4", folder: "10", from: "no-reply@serwis.example", to: "nikon@owoads.com", subject: "Faktura", html: "x", time: minutes(-90) },
      { id: "5", thread: "5", folder: "10", from: "stary@x.example", to: "nikon@owoads.com", subject: "Stare", html: "x", time: minutes(-60 * 24 * 40) },
    ];
    await sync();
    const all = await listThreads(db, ivan, org, { folder: "wszystkie" });
    expect(all.map((t) => [t.subject, t.category, t.clientName, t.unread, t.waiting])).toEqual([
      ["Faktura", "notification", null, true, false],
      ["Zapytanie", "mail", null, false, false],
      ["Pytanie", "mail", "Barowo", false, false],
    ]);
    expect(all[1].boxId).toBe(await boxId("kontakt@owoads.com"));
    expect(all[1].snippet).toContain("Otwórz ją w Zoho");
    const thread = (await getThread(db, ivan, org, all[2].id))!;
    expect(thread.messages.map((m) => [m.direction, m.fromName, m.bodyText, m.files.map((f) => f.name)])).toEqual([
      ["in", "Marta Wiśniewska", "Dzień dobry", ["a.pdf"]], ["out", "", "Odpowiedź", []],
    ]);
    const before = await count();
    await sync();
    expect(await count()).toBe(before);
  });

  it("новое письмо клиента: та же ветка по «Re:», ждёт ответа", async () => {
    zoho.mails.push({ id: "6", thread: "99", folder: "10", from: "marta@barowo.example", to: "nikon@owoads.com", subject: "Odp: Pytanie", html: "A cena?", time: minutes(-5) });
    await sync();
    const [first] = await listThreads(db, nikon, org, { folder: "odpowiedz" });
    expect(first).toMatchObject({ subject: "Pytanie", unread: true, waiting: true, snippet: "A cena?" });
    expect((await getThread(db, nikon, org, first.id))!.messages).toHaveLength(3);
  });
});

describe("Zoho: отправка", () => {
  it("ответ уходит один раз как reply, а копия из «Sent» привязывается к нему", async () => {
    const [thread] = await listThreads(db, nikon, org, { folder: "odpowiedz" });
    const input = await draft({ threadId: thread.id, subject: "Re: Pytanie", clientId: thread.clientId });
    expect(await sendDraft(db, nikon, org, input)).toBe("queued");
    // Очередь не берёт письмо, которое уже отправляется, и отменить его нельзя.
    await runMailQueue(db, env, request);
    expect(zoho.sent).toHaveLength(0);
    expect(await cancelScheduled(db, nikon, org, input.id)).toBe(false);
    expect(await deliver(db, env, input.id, request)).toBe("sent");
    expect(zoho.sent).toHaveLength(1);
    expect(zoho.sent[0].path).toBe("/777/messages/6");
    expect(zoho.sent[0].body).toMatchObject({ action: "reply", fromAddress: "nikon@owoads.com", toAddress: "marta@barowo.example", subject: "Re: Pytanie" });
    expect(String(zoho.sent[0].body.content)).toContain("https://owocrm.com/hub/mail-logo.png");
    expect(await deliver(db, env, input.id, request)).toBe("failed");
    expect(zoho.sent).toHaveLength(1);
    const before = await count();
    zoho.mails.push({ id: "7", thread: "99", folder: "20", from: "nikon@owoads.com", to: "marta@barowo.example", subject: "Re: Pytanie", html: "x", time: Date.now() });
    await sync();
    expect(await count()).toBe(before);
    expect(await message(input.id)).toMatchObject({ status: "sent", external_id: "777:7" });
  });

  it("файлы: вложение и картинка в тексте, без ссылок на Hub", async () => {
    const file = (await saveFile(db, nikon, org, { name: "oferta.pdf", mime: "application/pdf", content: Buffer.from("%PDF") }))!;
    const image = (await saveFile(db, nikon, org, { name: "foto.png", mime: "image/png", content: Buffer.from("png") }))!;
    const input = await draft({ fileIds: [file.id], bodyHtml: `<p>Treść</p><p><img src="/poczta/plik/${image.id}" alt=""></p>` });
    await sendDraft(db, nikon, org, input);
    expect(await deliver(db, env, input.id, request)).toBe("sent");
    expect([...zoho.uploads].sort()).toEqual(["foto.png", "oferta.pdf"]);
    expect(zoho.sent[0].path).toBe("/777/messages");
    expect(zoho.sent[0].body.attachments).toEqual([{ storeName: "s", attachmentName: "oferta.pdf", attachmentPath: "/p" }]);
    expect(String(zoho.sent[0].body.content)).toContain('src="/zm/Image?a=1&amp;b=2"');
    expect(String(zoho.sent[0].body.content)).not.toContain("/poczta/plik/");
  });

  it("отложенное уходит само в своё время, временная ошибка повторяется, отказ возвращает в черновики", async () => {
    const later = await draft();
    expect(await sendDraft(db, nikon, org, later, new Date(Date.now() + 3_600_000).toISOString())).toBe("scheduled");
    await runMailQueue(db, env, request);
    expect(zoho.sent).toHaveLength(0);
    const due = () => pg.query("update hub.mail_messages set scheduled_at = now() - interval '9 minutes' where id = $1", [later.id]);
    await due();
    zoho.send = "down";
    await runMailQueue(db, env, request);
    expect(await message(later.id)).toMatchObject({ status: "draft", send_error: "failed" });
    // Пять попыток исчерпаны за один проход, потому что срок давно прошёл. Новая отправка начинается с нуля.
    await sendDraft(db, nikon, org, later, new Date(Date.now() + 3_600_000).toISOString());
    await due();
    zoho.send = "ok";
    await runMailQueue(db, env, request);
    expect(zoho.sent).toHaveLength(1);
    expect(await message(later.id)).toMatchObject({ status: "sent", send_error: "" });

    const bad = await draft();
    await sendDraft(db, nikon, org, bad);
    zoho.send = "reject";
    expect(await deliver(db, env, bad.id, request)).toBe("rejected");
    expect((await listThreads(db, nikon, org, { folder: "szkice" })).find((t) => t.messageId === bad.id)).toMatchObject({ sendError: "rejected" });
  });

  it("обрыв посреди отправки: письмо не повторяется, а находится в «Sent»", async () => {
    const input = await draft({ subject: "Niepewne" });
    await sendDraft(db, nikon, org, input);
    zoho.send = "drop";
    expect(await deliver(db, env, input.id, request)).toBe("unknown");
    await runMailQueue(db, env, request);
    expect(zoho.sent).toHaveLength(1);
    expect(await message(input.id)).toMatchObject({ status: "draft", send_error: "unknown" });
    zoho.mails.push({ id: "8", thread: "8", folder: "20", from: "nikon@owoads.com", to: "marta@barowo.example", subject: "Niepewne", html: "x", time: Date.now() });
    await sync();
    expect(await message(input.id)).toMatchObject({ status: "sent", send_error: "", external_id: "777:8" });
  });

  it("доступ отозван: ящик просит подключить заново; отключение возвращает письма в черновики", async () => {
    await pg.query("update hub.mail_connections set access_expires_at = now()");
    zoho.grant = "revoked";
    await sync();
    expect((await mailOverview(db, nikon, org)).boxes.find((b) => b.address === "nikon@owoads.com")!.problem).toBe("auth");
    zoho.grant = "ok";
    await connect("nikon@owoads.com");
    expect((await mailOverview(db, nikon, org)).boxes.find((b) => b.address === "nikon@owoads.com")!.problem).toBe("");

    const waiting = await draft();
    await sendDraft(db, nikon, org, waiting, new Date(Date.now() + 3_600_000).toISOString());
    const own = await boxId("nikon@owoads.com");
    expect(await disconnectBox(db, { organizationId: org, userId: ivan, boxId: own }, request)).toBe(false);
    expect(await disconnectBox(db, { organizationId: org, userId: nikon, boxId: own }, request)).toBe(true);
    expect(await message(waiting.id)).toMatchObject({ status: "draft", send_error: "auth" });
    expect((await pg.query("select 1 from hub.mail_connections")).rows).toHaveLength(1); // общий ящик ещё подключён
    const revoked = zoho.revoked;
    await disconnectBox(db, { organizationId: org, userId: nikon, boxId: await boxId("kontakt@owoads.com") }, request);
    expect(zoho.revoked).toBe(revoked + 1);
    expect((await pg.query("select 1 from hub.mail_connections")).rows).toHaveLength(0);
    expect(await sendDraft(db, nikon, org, await draft())).toBe("not_connected");
  });
});

describe("Письма системы из Resend", () => {
  const log = [
    { id: "r3", from: "OWO <raporty@owocrm.com>", to: ["marta@barowo.example"], subject: "Raport tygodniowy Google Ads", created_at: new Date(NOW - 3_600_000).toISOString(), last_event: "sent" },
    { id: "r2", from: "alerty@owocrm.com", to: ["adam@agent.example"], subject: "Nowy lead: Anna", created_at: new Date(NOW - 2 * 86_400_000).toISOString(), last_event: "bounced" },
    { id: "r1", from: "hub@owocrm.com", to: ["nikon@owoads.com"], subject: "Kod do OWO Hub: 123 456", created_at: new Date(NOW - 3 * 86_400_000).toISOString(), last_event: "delivered" },
    { id: "r0", from: "biuro@barowo.example", to: ["x@y.example"], subject: "Cudza domena", created_at: new Date(NOW - 3 * 86_400_000).toISOString(), last_event: "delivered" },
  ];
  let status = 200;
  const bodies: string[] = [];
  const resend = (async (url: string, init: RequestInit) => {
    expect(init.method ?? "GET").toBe("GET");
    if (status !== 200) return new Response("{}", { status });
    const id = /\/emails\/(\w+)$/.exec(url)?.[1];
    if (!id) return Response.json({ object: "list", has_more: false, data: log });
    bodies.push(id);
    return Response.json({ html: "<p>Kliknięcia: 120</p>", text: null });
  }) as unknown as typeof fetch;
  const run = async () => {
    await pg.query("update hub.mail_boxes set next_sync_at = now() - interval '1 second'");
    await syncSystemMail(db, { RESEND_API_KEY: "k" }, resend);
  };
  const system = async () => (await mailOverview(db, nikon, org)).boxes.find((b) => b.kind === "system")!;

  it("ключ без права чтения: понятная ошибка", async () => {
    status = 401;
    await run();
    expect(await system()).toMatchObject({ problem: "auth", syncedAt: null });
    status = 200;
  });

  it("рапорты с текстом, уведомления без текста, коды и чужие домены мимо", async () => {
    await run();
    expect(await system()).toMatchObject({ problem: "", provider: "resend" });
    const [report] = await listThreads(db, nikon, org, { folder: "raporty" });
    expect(report).toMatchObject({ clientName: "Barowo", status: "sent", delivered: false, snippet: "Kliknięcia: 120" });
    const [note] = (await listThreads(db, nikon, org, { folder: "powiadomienia", q: "lead" }));
    expect(note).toMatchObject({ status: "bounced", snippet: "", fromEmail: "alerty@owocrm.com" });
    expect(bodies).toEqual(["r3"]);
    expect((await listThreads(db, nikon, org, { folder: "odbite" })).map((t) => t.subject)).toEqual(["Nowy lead: Anna"]);
    for (const q of ["Kod do", "Cudza"]) expect(await listThreads(db, nikon, org, { folder: "wszystkie", q })).toHaveLength(0);
  });

  it("статус обновляется без копий; время первой загрузки честно неизвестно", async () => {
    log[0].last_event = "delivered";
    const before = await count();
    await run();
    await run();
    expect(await count()).toBe(before);
    expect(bodies).toEqual(["r3"]);
    const [report] = await listThreads(db, nikon, org, { folder: "raporty" });
    expect(report.delivered).toBe(true);
    const events = async (id: string) => (await getThread(db, nikon, org, id))!.messages[0].events.map((e) => [e.type, e.approx]);
    expect(await events(report.id)).toEqual([["sent", false], ["delivered", false]]);
    const [note] = await listThreads(db, nikon, org, { folder: "odbite" });
    expect((await events(note.id)).sort()).toEqual([["bounced", true], ["sent", false]]);
  });
});
