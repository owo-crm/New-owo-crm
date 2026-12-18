import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb, createUser, asUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { syncAdAccounts } from "@/lib/ads/sync";
import { encryptSecret } from "@/lib/mail/secret";

/** Synchronizacja Google Search Console bez sieci: odpowiedzi Google podmienione. */
const OWNER = "f2000000-0000-4000-8000-000000000001";
let pg: PGlite;
let db: Database;
let org: string;

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const ENV = {
  GOOGLE_SC_CLIENT_EMAIL: "owo@test.iam.gserviceaccount.com",
  // Jak w zmiennej Railway: znaki nowej linii zapisane jako „\n”.
  GOOGLE_SC_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n"),
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

const seen: string[] = [];
const fakeFetch: typeof fetch = async (input, init) => {
  const url = String(input);
  seen.push(url);
  if (url.includes("oauth2.googleapis.com")) {
    const body = new URLSearchParams(String(init?.body));
    if (body.get("grant_type") === "refresh_token")
      return body.get("refresh_token") === "rt-good" ? json({ access_token: "oauth-tok" }) : json({ error: "invalid_grant" }, 400);
    const assertion = new URLSearchParams(String(init?.body)).get("assertion") ?? "";
    return assertion.split(".").length === 3 ? json({ access_token: "tok" }) : json({ error: "invalid_grant" }, 400);
  }
  if (url.includes("searchAnalytics/query"))
    return json({
      rows: [
        { keys: ["2026-12-10"], clicks: 12, impressions: 400, position: 8.456 },
        { keys: ["2026-12-11"], clicks: 3, impressions: 0, position: 0 },
      ],
    });
  if (url.endsWith("/sitemaps"))
    return json({ sitemap: [{ errors: "0", warnings: "1", lastDownloaded: "2026-12-12T10:00:00Z" }] });
  return json({ error: { message: "nope" } }, 404);
};

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (x: { query: PGlite["query"] }) => ({
    query: (sql: string, params?: unknown[]) => x.query(sql, params, { parsers }) as never,
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  await createUser(pg, OWNER);
  org = (
    await asUser(pg, OWNER, () =>
      pg.query<{ id: string }>("select public.create_organization('Seo','x-seo') as id"),
    )
  ).rows[0].id;
  await pg.query(
    "insert into public.ad_accounts (organization_id, platform, external_id, name) values ($1,'search_console','sc-domain:agentwkapeluszu.pl','Strona')",
    [org],
  );
});
afterAll(() => pg.close());

describe("Search Console", () => {
  it("bez klucza konta usługi nic nie robi", async () => {
    expect(await syncAdAccounts(db, {}, new Date("2026-12-14"), fakeFetch)).toMatchObject({ skipped: true });
  });

  it("zapisuje dni, pozycję i stan mapy witryny; powtórka aktualizuje", async () => {
    expect(await syncAdAccounts(db, ENV, new Date("2026-12-14"), fakeFetch)).toMatchObject({ synced: 1, failed: 0, rows: 2 });
    expect(seen.some((u) => u.includes(encodeURIComponent("sc-domain:agentwkapeluszu.pl")))).toBe(true);
    await pg.query("update public.ad_accounts set last_synced_at = null");
    await syncAdAccounts(db, ENV, new Date("2026-12-14"), fakeFetch);
    const rows = await pg.query<{ date: string; clicks: number; impressions: number; position: string | null }>(
      "select to_char(date,'YYYY-MM-DD') as date, clicks::int, impressions::int, position::text from public.seo_daily order by date",
    );
    expect(rows.rows).toEqual([
      { date: "2026-12-10", clicks: 12, impressions: 400, position: "8.46" },
      { date: "2026-12-11", clicks: 3, impressions: 0, position: null },
    ]);
    const acc = await pg.query<{ seo_status: { errors: number; warnings: number; sitemaps: number }; last_error: string | null }>(
      "select seo_status, last_error from public.ad_accounts where platform='search_console'",
    );
    expect(acc.rows[0]).toMatchObject({ last_error: null, seo_status: { sitemaps: 1, errors: 0, warnings: 1 } });
  });

  it("brak dostępu do strony — czytelny błąd w koncie", async () => {
    await pg.query("update public.ad_accounts set last_synced_at = null");
    const denied: typeof fetch = async (input, init) =>
      String(input).includes("searchAnalytics") ? json({ error: { message: "User does not have sufficient permission for site" } }, 403) : fakeFetch(input, init);
    expect(await syncAdAccounts(db, ENV, new Date("2026-12-14"), denied)).toMatchObject({ failed: 1 });
    const acc = await pg.query<{ last_error: string }>("select last_error from public.ad_accounts where platform='search_console'");
    expect(acc.rows[0].last_error).toContain("brak dostępu do tej strony");
  });

  it("logowanie Google firmy (OAuth) zamiast klucza; wygasłe połączenie — czytelny błąd", async () => {
    const KEY = Buffer.alloc(32, 7).toString("base64");
    const OAUTH = { GOOGLE_OAUTH_CLIENT_ID: "id", GOOGLE_OAUTH_CLIENT_SECRET: "sec", MAIL_SECRET_KEY: KEY };
    await pg.query("update public.ad_accounts set last_synced_at = null");
    expect(await syncAdAccounts(db, OAUTH, new Date("2026-12-14"), fakeFetch)).toMatchObject({ failed: 1 });
    await pg.query("insert into public.google_connections (organization_id, refresh_token_enc, email) values ($1,$2,'a@b.pl')", [org, encryptSecret("rt-good", KEY)]);
    await pg.query("update public.ad_accounts set last_synced_at = null");
    expect(await syncAdAccounts(db, OAUTH, new Date("2026-12-14"), fakeFetch)).toMatchObject({ synced: 1, failed: 0 });
    await pg.query("update public.google_connections set refresh_token_enc = $1", [encryptSecret("rt-bad", KEY)]);
    await pg.query("update public.ad_accounts set last_synced_at = null");
    expect(await syncAdAccounts(db, OAUTH, new Date("2026-12-14"), fakeFetch)).toMatchObject({ failed: 1 });
    const acc = await pg.query<{ last_error: string }>("select last_error from public.ad_accounts where platform='search_console'");
    expect(acc.rows[0].last_error).toContain("połączenie wygasło");
  });
});
