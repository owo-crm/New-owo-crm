import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { syncAdAccounts } from "@/lib/ads/sync";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import { createClient, type Who } from "@/lib/hub/clients-repository";
import {
  attachSource, compareSource, deleteGoogleConnection, detachSource, getClientSources, getGoogleConnection, listAvailable, saveGoogleConnection,
  setClientCrm, setUseHub,
} from "@/lib/hub/sources-repository";
import { encryptSecret } from "@/lib/mail/secret";

/** Подключения Hub без сети: ответы Meta и Google подменены. */
const ADAM = "f3000000-0000-4000-8000-000000000001";
const OTHER = "f3000000-0000-4000-8000-000000000002";
const KEY = Buffer.alloc(32, 7).toString("base64");
const ENV = { META_ACCESS_TOKEN: "m", GOOGLE_OAUTH_CLIENT_ID: "i", GOOGLE_OAUTH_CLIENT_SECRET: "s", MAIL_SECRET_KEY: KEY };
const SITE = "sc-domain:agentwkapeluszu.pl";

let pg: PGlite;
let db: Database;
let who: Who;
let adam: string;
let other: string;
/** Какие refresh-токены Google сейчас принимает и видит ли вход Hub сайт. */
let valid: Set<string>;
let hubSeesSite: boolean;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const today = (minus: number) => new Date(Date.now() - minus * 86_400_000).toISOString().slice(0, 10);
const net: typeof fetch = async (input, init) => {
  const url = String(input);
  const token = String((init?.headers as Record<string, string>)?.authorization ?? "");
  if (url.includes("/me/adaccounts"))
    return json({ data: [{ account_id: "111", name: "Adam Ads", currency: "PLN" }, { account_id: "222", name: "Bar", currency: "EUR" }] });
  if (url.includes("/act_") && url.includes("/insights"))
    return json({ data: [{ date_start: today(1), campaign_id: "c", campaign_name: "refi", spend: "12.50", impressions: "100", clicks: "7", actions: [{ action_type: "lead", value: "2" }] }] });
  if (url.includes("oauth2.googleapis.com")) {
    const refresh = new URLSearchParams(String(init?.body)).get("refresh_token")!;
    return valid.has(refresh) ? json({ access_token: refresh }) : json({ error: "invalid_grant" }, 400);
  }
  if (token.endsWith("hub") && !hubSeesSite && !url.endsWith("/sites")) return json({ error: { message: "no" } }, 403);
  if (url.endsWith("/v3/sites"))
    return json({
      siteEntry: [
        { siteUrl: SITE, permissionLevel: "siteRestrictedUser" },
        { siteUrl: "https://www.agentwkapeluszu.pl/", permissionLevel: "siteFullUser" },
        { siteUrl: "https://nowy.pl/", permissionLevel: "siteOwner" },
        { siteUrl: "https://obcy.pl/", permissionLevel: "siteUnverifiedUser" },
      ],
    });
  if (url.includes("searchAnalytics"))
    return json({ rows: [{ keys: [today(10)], clicks: token.endsWith("hub") ? 5 : 4, impressions: 50, position: 3 }] });
  return json({ sitemap: [] });
};

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"] }) => ({ query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  await createLoginCode(db, "nikon@owoads.com", "123456");
  const login = await verifyLoginCode(db, "nikon@owoads.com", "123456");
  if (login.status !== "ok") throw new Error("login failed");
  who = { userId: login.userId, organizationId: await hubOrganizationId(db) };
  const org = async (user: string, slug: string) => {
    await createUser(pg, user);
    return (await pgAsUser(pg, user, () => pg.query<{ id: string }>("select public.create_organization($1, $1) as id", [slug]))).rows[0].id;
  };
  adam = await org(ADAM, "adam-crm");
  other = await org(OTHER, "inna-crm");
});
afterAll(() => pg.close());

let client: string;
beforeEach(async () => {
  valid = new Set(["hub", "adam"]);
  hubSeesSite = true;
  await pg.exec("delete from hub.clients; delete from public.ad_accounts; delete from hub.connections; delete from public.google_connections;");
  await saveGoogleConnection(db, who, "hub", "biuro@owoads.com", KEY);
  client = await createClient(db, who, { name: "Adam", about: "", ownerId: null }, 7);
});

const account = async (org: string, platform: string, external: string) =>
  (await pg.query<{ id: string }>("insert into public.ad_accounts (organization_id, platform, external_id, name) values ($1,$2,$3,'Stare') returning id", [org, platform, external])).rows[0].id;
const attach = (platform: "meta" | "search_console", id: string, to = client) => attachSource(db, ENV, who, to, platform, id, net);
const sources = async (id = client) => (await getClientSources(db, who, id)).sources;

/** Адам как сейчас: сайт загружается его собственным входом Google. */
async function adamAsToday() {
  const id = await account(adam, "search_console", SITE);
  await pg.query("insert into public.google_connections (organization_id, refresh_token_enc) values ($1,$2)", [adam, encryptSecret("adam", KEY)]);
  await setClientCrm(db, who, client, adam);
  return id;
}

describe("вход Google и списки", () => {
  it("токен зашифрован, партнёр его прочитать не может", async () => {
    expect((await pg.query<{ secret_enc: string }>("select secret_enc from hub.connections")).rows[0].secret_enc).toMatch(/^v1:/);
    expect(await getGoogleConnection(db, who)).toMatchObject({ email: "biuro@owoads.com" });
    await expect(pgAsUser(pg, who.userId, () => pg.query("select * from hub.connections"))).rejects.toThrow(/permission denied/);
  });

  it("показывает доступное и чьё оно, без неподтверждённых сайтов", async () => {
    await attach("meta", "111");
    const list = await listAvailable(db, ENV, who, net);
    expect(list.meta.items.map((i) => [i.externalId, i.clientName])).toEqual([["111", "Adam"], ["222", null]]);
    expect(list.search_console.items.map((i) => i.name)).not.toContain("obcy.pl");
  });

  it("одна платформа не работает → другая всё равно видна", async () => {
    valid.delete("hub");
    const list = await listAvailable(db, ENV, who, net);
    expect(list.search_console).toMatchObject({ connected: false, items: [] });
    expect(list.search_console.error).toContain("wygasło");
    expect(list.meta.connected).toBe(true);
    await deleteGoogleConnection(db, who);
    expect((await listAvailable(db, { META_ACCESS_TOKEN: "m" }, who, net)).search_console).toMatchObject({ configured: false, error: null });
  });
});

describe("привязка к клиенту", () => {
  it("клиент без CRM: цифры в фирме Hub, в чужие CRM не попадают", async () => {
    const res = await attach("meta", "222");
    expect(res).toMatchObject({ ok: true, organizationId: who.organizationId });
    await syncAdAccounts(db, ENV, new Date(), net);
    expect(await sources()).toMatchObject([{ platform: "meta", currency: "EUR", spend: 1250, clicks: 7, leads: 2, lastError: null }]);
    expect((await pgAsUser(pg, ADAM, () => pg.query("select * from public.ad_spend"))).rows).toEqual([]);
  });

  it("аккаунт из CRM остаётся той же записью, даже если записан с act_", async () => {
    const id = await account(adam, "meta", "act_111");
    await setClientCrm(db, who, client, adam);
    expect(await attach("meta", "111")).toMatchObject({ ok: true, accountId: id, organizationId: adam });
    expect((await pg.query("select 1 from public.ad_accounts")).rows).toHaveLength(1);
    const [s] = await sources();
    await detachSource(db, who, client, s.id);
    // Он работал в CRM до Hub, поэтому продолжает загружаться.
    expect((await pg.query<{ status: string }>("select status from public.ad_accounts")).rows[0].status).toBe("active");
  });

  it("аккаунт, созданный через Hub, после отключения останавливается и возвращается", async () => {
    await attach("meta", "222");
    await detachSource(db, who, client, (await sources())[0].id);
    expect((await pg.query<{ status: string }>("select status from public.ad_accounts")).rows).toEqual([{ status: "paused" }]);
    expect(await attach("meta", "222")).toMatchObject({ ok: true });
    expect(await sources()).toMatchObject([{ paused: false }]);
  });

  it("не даёт назначить чужое, недоступное и один сайт дважды", async () => {
    const second = await createClient(db, who, { name: "Bar", about: "", ownerId: null }, 0);
    await attach("meta", "111");
    expect(await attach("meta", "111", second)).toEqual({ ok: false, error: "taken" });
    expect(await attach("meta", "999")).toEqual({ ok: false, error: "unavailable" });
    await account(other, "meta", "222");
    expect(await attach("meta", "222")).toEqual({ ok: false, error: "otherCrm" });
    await attach("search_console", SITE);
    expect(await attach("search_console", "https://www.agentwkapeluszu.pl/")).toEqual({ ok: false, error: "sameSite" });
  });

  it("CRM: одна на клиента, при привязанных аккаунтах не меняется", async () => {
    const second = await createClient(db, who, { name: "Bar", about: "", ownerId: null }, 0);
    expect(await setClientCrm(db, who, client, who.organizationId)).toEqual({ ok: false, error: "gone" });
    expect(await setClientCrm(db, who, client, adam)).toEqual({ ok: true });
    expect(await setClientCrm(db, who, second, adam)).toEqual({ ok: false, error: "crmTaken" });
    expect((await getClientSources(db, who, second)).crms.map((c) => c.id)).not.toContain(adam);
    await attach("meta", "111");
    expect(await setClientCrm(db, who, client, null)).toEqual({ ok: false, error: "hasSources" });
  });
});

describe("перевод сайта Адама", () => {
  const seo = async () => (await pg.query<{ clicks: number }>("select clicks::int from public.seo_daily")).rows.map((r) => r.clicks);
  const again = () => pg.query("update public.ad_accounts set last_synced_at = null");

  it("привязка ничего не меняет, пока не переключили", async () => {
    await adamAsToday();
    expect(await attach("search_console", SITE)).toMatchObject({ ok: true });
    expect(await sources()).toMatchObject([{ useHub: false }]);
    await syncAdAccounts(db, ENV, new Date(), net);
    expect(await seo()).toEqual([4]);
  });

  it("сравнение, переключение, запасной вход и возврат", async () => {
    await adamAsToday();
    await attach("search_console", SITE);
    await syncAdAccounts(db, ENV, new Date(), net);
    const [{ id }] = await sources();
    expect(await compareSource(db, ENV, who, client, id, new Date(), net)).toMatchObject({
      ok: true,
      comparison: { hub: { clicks: 5, impressions: 50 }, crm: { clicks: 4, impressions: 50 } },
    });
    expect(await setUseHub(db, ENV, who, client, id, true, net)).toEqual({ ok: true });
    await again();
    await syncAdAccounts(db, ENV, new Date(), net);
    expect(await seo()).toEqual([5]);

    // Вход Hub потерял доступ: данные идут прежним входом, в Hub видна причина, в CRM ошибки нет.
    hubSeesSite = false;
    await again();
    expect(await syncAdAccounts(db, ENV, new Date(), net)).toMatchObject({ synced: 1, failed: 0 });
    expect(await seo()).toEqual([4]);
    expect(await sources()).toMatchObject([{ lastError: null, hubError: expect.stringContaining("brak dostępu") }]);

    // Не работают оба: ошибка у аккаунта, прежние цифры на месте.
    valid.clear();
    await again();
    expect(await syncAdAccounts(db, ENV, new Date(), net)).toMatchObject({ failed: 1 });
    expect(await seo()).toEqual([4]);

    expect(await setUseHub(db, ENV, who, client, id, false, net)).toEqual({ ok: true });
    expect(await sources()).toMatchObject([{ useHub: false, hubError: null }]);
  });

  it("не переключает на вход, который сайт не видит", async () => {
    await adamAsToday();
    await attach("search_console", SITE);
    hubSeesSite = false;
    const [{ id }] = await sources();
    expect(await setUseHub(db, ENV, who, client, id, true, net)).toMatchObject({ ok: false, error: "google" });
    expect(await sources()).toMatchObject([{ useHub: false }]);
  });
});

it("изоляция: чужая фирма не видит привязок, партнёр не пишет мимо сервера", async () => {
  await attach("meta", "111");
  expect((await pgAsUser(pg, ADAM, () => pg.query("select * from hub.client_sources"))).rows).toEqual([]);
  expect((await pgAsUser(pg, who.userId, () => pg.query("select * from hub.client_sources"))).rows).toHaveLength(1);
  await expect(pgAsUser(pg, who.userId, () => pg.query("delete from hub.client_sources"))).rejects.toThrow(/permission denied/);
});
