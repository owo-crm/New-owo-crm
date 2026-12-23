import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import { connectZoho, disconnectBox } from "@/lib/hub/poczta/connection";
import { deliver } from "@/lib/hub/poczta/delivery";
import { getThread, listThreads, mailOverview, sendDraft } from "@/lib/hub/poczta/repository";
import { syncZoho } from "@/lib/hub/poczta/sync";

/** kontakt@ в Zoho сделан группой: своего входа нет, копия письма приходит каждому участнику. Zoho здесь заглушка. */
type Mail = { id: string; from: string; to: string; subject: string; got: number; written: number; read?: boolean; out?: boolean };
const KONTAKT = "kontakt@owoads.com";
const NOW = Date.now();
const at = (minutes: number) => NOW + minutes * 60_000;
const accounts: Record<string, { email: string; mails: Mail[] }> = {
  "1": { email: "nikon@owoads.com", mails: [] }, "2": { email: "ivan@owoads.com", mails: [] },
};
let sent: { path: string; body: Record<string, unknown> }[] = [];
let loaded: string[] = [];
let reject = false;
const ok = (data: unknown) => Response.json({ status: { code: 200 }, data });
const request = (async (input: string, init: RequestInit = {}) => {
  const url = new URL(input);
  if (url.hostname === "accounts.zoho.eu") {
    if (url.pathname.endsWith("/revoke")) return Response.json({});
    const code = (init.body as URLSearchParams).get("code");
    return Response.json({ access_token: `t${code}`, refresh_token: "r", expires_in: 3600 });
  }
  const token = /t(\d)$/.exec((init.headers as Record<string, string>).Authorization)![1];
  const path = url.pathname.replace("/api/accounts", "");
  // Адрес группы виден среди адресов отправителя, но аккаунту не принадлежит.
  if (path === "") return ok([{ accountId: token, primaryEmailAddress: accounts[token].email, sendMailDetails: [{ fromAddress: KONTAKT, status: true }] }]);
  const account = path.split("/")[1];
  expect(account).toBe(token);
  if (init.method === "POST") {
    if (reject) return Response.json({ status: { code: 400 } }, { status: 400 });
    sent.push({ path, body: JSON.parse(String(init.body)) });
    return ok({});
  }
  if (path.endsWith("/folders")) return ok([{ folderId: "10", folderType: "Inbox", path: "/Inbox" }, { folderId: "20", folderType: "Sent", path: "/Sent" }]);
  if (path.endsWith("/messages/view")) {
    const out = url.searchParams.get("folderId") === "20";
    const list = accounts[account].mails.filter((m) => Boolean(m.out) === out).sort((a, b) => b.got - a.got);
    return ok(url.searchParams.get("start") !== "1" ? [] : list.map((m) => ({
      messageId: m.id, threadId: m.id, subject: m.subject, sender: m.from, fromAddress: m.from, toAddress: m.to, ccAddress: "",
      receivedTime: String(m.got), sentDateInGMT: String(m.written), status: m.read ? "1" : "0", hasAttachment: "0", hasInline: "0",
    })));
  }
  loaded.push(`${account}:${/messages\/(\d+)/.exec(path)![1]}`);
  return ok({ content: "<p>Dzień dobry</p>" });
}) as unknown as typeof fetch;

const env = { ZOHO_CLIENT_ID: "id", ZOHO_CLIENT_SECRET: "secret" };
let pg: PGlite;
let db: Database;
let org: string;
let nikon: string;
let ivan: string;
const boxId = async (address: string) => (await pg.query<{ id: string }>("select id from hub.mail_boxes where address = $1", [address])).rows[0].id;
const connect = async (account: string, userId: string, address = accounts[account].email) =>
  connectZoho(db, env, { organizationId: org, userId, email: accounts[account].email, boxId: await boxId(address), code: account, region: "eu", redirectUri: "https://x/cb" }, request);
const sync = async () => {
  await pg.query("update hub.mail_connections set next_sync_at = now() - interval '1 second'");
  await syncZoho(db, env, request);
};
const provider = async () => (await mailOverview(db, nikon, org)).boxes.find((b) => b.address === KONTAKT)!.provider;
const inGroup = async (user = nikon) => {
  const id = await boxId(KONTAKT);
  return (await listThreads(db, user, org, { folder: "wszystkie" })).filter((t) => t.boxId === id);
};
const reply = async (threadId: string, userId: string) => {
  const id = randomUUID();
  const outcome = await sendDraft(db, userId, org, {
    id, threadId, boxId: await boxId(KONTAKT), clientId: null, recipients: [{ name: "", email: "lead@firma.example" }],
    subject: "Re: Zapytanie", bodyHtml: "<p>Dzień dobry, odpowiadam</p>", track: false, fileIds: [],
  });
  return { id, outcome };
};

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
  const login = async (email: string) => {
    await createLoginCode(db, email, "123456");
    return ((await verifyLoginCode(db, email, "123456")) as { userId: string }).userId;
  };
  nikon = await login("nikon@owoads.com");
  ivan = await login("ivan@owoads.com");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await pg.close();
});
beforeEach(() => {
  sent = [];
  loaded = [];
  reject = false;
});

describe("Общий адрес как группа Zoho", () => {
  it("включается сам, когда подключён первый личный ящик, и не достаётся одному человеку", async () => {
    expect(await provider()).toBe("none");
    await connect("1", nikon);
    expect(await provider()).toBe("group");
    await connect("2", ivan);
    expect(await provider()).toBe("group");
  });

  it("копии у двух участников = одно письмо в разделе kontakt@, второй раз текст не загружается", async () => {
    accounts["1"].mails.push({ id: "11", from: "lead@firma.example", to: KONTAKT, subject: "Zapytanie", got: at(-30), written: at(-31), read: true });
    accounts["2"].mails.push(
      { id: "21", from: "lead@firma.example", to: KONTAKT, subject: "Zapytanie", got: at(-24), written: at(-31) },
      { id: "22", from: "lead@firma.example", to: "ivan@owoads.com", subject: "Prywatnie", got: at(-20), written: at(-20) },
    );
    await sync();
    await sync();
    expect(await inGroup()).toHaveLength(1);
    expect(loaded.sort()).toEqual(["1:11", "2:22"]);
    expect((await listThreads(db, nikon, org, { folder: "wszystkie" })).map((t) => t.subject).sort()).toEqual(["Prywatnie", "Zapytanie"]);
  });

  it("миграция переносит уже загруженные письма группы из личного ящика", async () => {
    const own = await boxId("nikon@owoads.com");
    await pg.query("update hub.mail_threads set box_id = $1", [own]);
    const sql = readFileSync("db/migrations/20261224000075_hub_mail_group.sql", "utf8");
    await pg.exec(sql.slice(sql.indexOf("update hub.mail_threads")));
    expect((await inGroup()).map((t) => t.subject)).toEqual(["Zapytanie"]);
  });

  it("прочитал Никон в Zoho: у Ивана письмо остаётся новым", async () => {
    expect((await inGroup(nikon))[0].unread).toBe(false);
    expect((await inGroup(ivan))[0].unread).toBe(true);
  });

  it("два разных письма с одной темой не склеиваются, даже если копии пришли вразнобой", async () => {
    const form = { from: "formularz@strona.example", to: KONTAKT, subject: "Nowe zapytanie" };
    accounts["1"].mails.push({ ...form, id: "12", got: at(-10), written: at(-10) });
    await sync();
    accounts["2"].mails.push({ ...form, id: "23", got: at(-9.5), written: at(-9.6) });
    await sync();
    accounts["1"].mails.push({ ...form, id: "13", got: at(-9.4), written: at(-9.6) });
    accounts["2"].mails.push({ ...form, id: "24", got: at(-9.3), written: at(-10) });
    await sync();
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from hub.mail_messages where subject = 'Nowe zapytanie'");
    expect(rows[0].n).toBe(2);
  });

  it("каждый отвечает от kontakt@ через свой ящик и на свою копию письма", async () => {
    const [thread] = (await inGroup()).filter((t) => t.subject === "Zapytanie");
    for (const [user, path] of [[nikon, "/1/messages/11"], [ivan, "/2/messages/21"]]) {
      const { id, outcome } = await reply(thread.id, user);
      expect(outcome).toBe("queued");
      expect(await deliver(db, env, id, request)).toBe("sent");
      expect(sent.at(-1)).toMatchObject({ path, body: { fromAddress: KONTAKT, action: "reply" } });
    }
    // Копия из «Sent» находит своё письмо, а ответ, написанный в самом Zoho, попадает в ту же папку.
    accounts["2"].mails.push(
      { id: "25", from: KONTAKT, to: "lead@firma.example", subject: "Re: Zapytanie", got: Date.now(), written: Date.now(), out: true },
      { id: "26", from: KONTAKT, to: "inny@firma.example", subject: "Z Zoho", got: Date.now(), written: Date.now(), out: true },
    );
    await sync();
    expect((await getThread(db, nikon, org, thread.id))!.messages).toHaveLength(3);
    expect((await inGroup()).map((t) => t.subject)).toContain("Z Zoho");
  });

  it("Zoho не разрешает писать от группы: письмо в черновиках. Без своего ящика отправить нельзя", async () => {
    const [thread] = (await inGroup()).filter((t) => t.subject === "Zapytanie");
    reject = true;
    const { id } = await reply(thread.id, nikon);
    expect(await deliver(db, env, id, request)).toBe("rejected");
    await disconnectBox(db, { organizationId: org, userId: ivan, boxId: await boxId("ivan@owoads.com") }, request);
    expect(await provider()).toBe("group");
    expect((await reply(thread.id, ivan)).outcome).toBe("own_box_needed");
    await disconnectBox(db, { organizationId: org, userId: nikon, boxId: await boxId("nikon@owoads.com") }, request);
    expect(await provider()).toBe("none");
  });

  it("если у адреса всё-таки свой вход, его можно подключить отдельно", async () => {
    expect(await connect("1", nikon, KONTAKT)).toMatchObject({ status: "ok" });
    expect(await provider()).toBe("zoho");
  });
});
