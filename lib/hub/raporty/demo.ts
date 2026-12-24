import { one, type Queryable } from "../../db/core.ts";
import { addDays } from "../calendar.ts";
import { warsawDay } from "../poczta/time.ts";
import { lastPeriod } from "./report.ts";

/**
 * Примерные цифры для «Przygotuj raport»: локальная база и тесты, после seedMailDemo (клиенты и ящики уже есть).
 * Barowo: Meta и сайт. Agent w Kapeluszu: CRM с Google, Meta и сайтом. Studio Fala: Meta перестала загружаться посреди недели.
 * Kwiaciarnia Lila: только сайт. Moto Serwis Rumia: ничего не подключено.
 */
type Campaign = { id: string; name: string; /** Грошей в день. */ spend: number; /** Дней между заявками. */ every: number };
const DAYS = 75;

const wave = (day: number, seed: number) => 1 + 0.28 * Math.sin((day + seed) * 0.9) + 0.14 * Math.sin((day + seed) * 2.3);

async function account(tx: Queryable, org: string, platform: string, externalId: string, name: string, error: string | null = null) {
  return (await one<{ id: string }>(
    tx,
    "insert into public.ad_accounts (organization_id, platform, external_id, name, last_synced_at, last_error) values ($1, $2, $3, $4, now(), $5) returning id",
    [org, platform, externalId, name, error],
  ))!.id;
}

async function fillAds(tx: Queryable, org: string, id: string, today: string, campaigns: Campaign[], loadedAt?: string) {
  const rows = campaigns.flatMap((c, i) =>
    Array.from({ length: DAYS }, (_, n) => {
      const day = addDays(today, n - DAYS + 1);
      const spend = Math.round(c.spend * wave(n, i * 5));
      const clicks = Math.round(spend / (95 + 20 * i));
      return { date: day, campaign_id: c.id, campaign_name: c.name, spend_grosze: spend, impressions: clicks * (38 + 6 * i), clicks, platform_leads: n % c.every ? 0 : 1 + (n % 3 === 0 ? 1 : 0) };
    }).filter((r) => !loadedAt || r.date <= loadedAt.slice(0, 10)),
  );
  await tx.query(
    `insert into public.ad_spend (organization_id, ad_account_id, date, campaign_id, campaign_name, spend_grosze, impressions, clicks, platform_leads, updated_at)
     select $1, $2, r.date, r.campaign_id, r.campaign_name, r.spend_grosze, r.impressions, r.clicks, r.platform_leads, coalesce($4::timestamptz, now())
       from jsonb_to_recordset($3::jsonb) as r(date date, campaign_id text, campaign_name text, spend_grosze bigint, impressions bigint, clicks bigint, platform_leads int)`,
    [org, id, JSON.stringify(rows), loadedAt ?? null],
  );
}

async function fillSeo(tx: Queryable, org: string, id: string, today: string, clicks: number) {
  const rows = Array.from({ length: DAYS - 3 }, (_, n) => {
    const c = Math.round(clicks * wave(n, 3) * (0.8 + n / DAYS / 3));
    return { date: addDays(today, n - DAYS + 1), clicks: c, impressions: c * 31 + 40, position: Number((9.4 - n / 40).toFixed(1)) };
  });
  await tx.query(
    `insert into public.seo_daily (organization_id, ad_account_id, date, clicks, impressions, position)
     select $1, $2, r.date, r.clicks, r.impressions, r.position from jsonb_to_recordset($3::jsonb) as r(date date, clicks bigint, impressions bigint, position numeric)`,
    [org, id, JSON.stringify(rows)],
  );
}

export async function seedReportDemo(tx: Queryable, now = new Date()) {
  const org = (await one<{ id: string }>(tx, "select id from public.organizations where slug = 'owo-hub'"))!.id;
  if (await one(tx, "select 1 from hub.client_sources where organization_id = $1 limit 1", [org])) return false;
  const today = warsawDay(now);
  const client = async (name: string) => (await one<{ id: string }>(tx, "select id from hub.clients where organization_id = $1 and name = $2", [org, name]))!.id;
  const attach = (clientId: string, platform: string, externalId: string, accountId: string) =>
    tx.query("insert into hub.client_sources (organization_id, client_id, platform, external_id, ad_account_id) values ($1, $2, $3, $4, $5)", [org, clientId, platform, externalId, accountId]);

  const barowo = await client("Barowo");
  const barowoMeta = await account(tx, org, "meta", "900001", "Barowo Meta");
  await fillAds(tx, org, barowoMeta, today, [
    { id: "b1", name: "Wesela 2027, zapytania", spend: 9_800, every: 1 },
    { id: "b2", name: "Eventy firmowe, Trójmiasto", spend: 6_100, every: 2 },
    { id: "b3", name: "Rolki z realizacji, ruch na stronę", spend: 2_300, every: 9 },
  ]);
  await attach(barowo, "meta", "900001", barowoMeta);
  const barowoSite = await account(tx, org, "search_console", "sc-domain:barowo.example", "barowo.example");
  await fillSeo(tx, org, barowoSite, today, 24);
  await attach(barowo, "search_console", "sc-domain:barowo.example", barowoSite);

  // Клиент с CRM: заявки и новые клиенты считаются по ней, Google Ads есть только там.
  const agent = await client("Agent w Kapeluszu");
  const crm = (await one<{ id: string }>(
    tx,
    "insert into public.organizations (name, slug, industry_preset, created_at) values ('CRM Agenta (przykład)', 'przyklad-agent-crm', 'event-services', $1) returning id",
    [`${addDays(today, -200)}T08:00:00Z`],
  ))!.id;
  await tx.query("update hub.clients set crm_organization_id = $2 where id = $1", [agent, crm]);
  const agentMeta = await account(tx, crm, "meta", "900002", "Agent Meta");
  await fillAds(tx, crm, agentMeta, today, [
    { id: "a1", name: "Sprzedaż mieszkania, Rumia", spend: 7_400, every: 2 },
    { id: "a2", name: "Bezpłatna wycena", spend: 5_200, every: 2 },
  ]);
  await attach(agent, "meta", "900002", agentMeta);
  const agentGoogle = await account(tx, crm, "google", "900-000-0003", "Agent Google Ads");
  await fillAds(tx, crm, agentGoogle, today, [{ id: "g1", name: "Agent nieruchomości Rumia", spend: 6_600, every: 2 }]);
  const agentSite = await account(tx, crm, "search_console", "sc-domain:agent.example", "agent.example");
  await fillSeo(tx, crm, agentSite, today, 15);
  await attach(agent, "search_console", "sc-domain:agent.example", agentSite);
  const won = (await one<{ key: string }>(tx, "select key from public.pipeline_stages where organization_id = $1 and kind = 'won' order by position limit 1", [crm]))!.key;
  const open = (await one<{ key: string }>(tx, "select key from public.pipeline_stages where organization_id = $1 and kind = 'open' order by position limit 1", [crm]))!.key;
  const leads = Array.from({ length: DAYS }, (_, n) => ({
    name: `Klient przykładowy ${n + 1}`, email: `klient${n + 1}@agent.example`, stage: n % 9 === 4 ? won : open,
    campaign: ["Bezpłatna wycena", "Agent nieruchomości Rumia", "Sprzedaż mieszkania, Rumia"][n % 3], at: `${addDays(today, n - DAYS + 1)}T10:00:00Z`,
  }));
  await tx.query(
    `insert into public.leads (organization_id, client_name, email, stage_key, utm, created_at)
     select $1, r.name, r.email, r.stage, jsonb_build_object('campaign', r.campaign), r.at
       from jsonb_to_recordset($2::jsonb) as r(name text, email text, stage text, campaign text, at timestamptz)`,
    [crm, JSON.stringify(leads)],
  );

  const fala = await client("Studio Fala");
  const falaMeta = await account(tx, org, "meta", "900004", "Studio Fala Meta", "Token wygasł (kod 190)");
  await fillAds(tx, org, falaMeta, today, [{ id: "f1", name: "Sesje rodzinne", spend: 4_100, every: 2 }], `${addDays(lastPeriod("week", today).from, 4)}T06:00:00Z`);
  await attach(fala, "meta", "900004", falaMeta);

  const lila = await client("Kwiaciarnia Lila");
  const lilaSite = await account(tx, org, "search_console", "sc-domain:lila.example", "lila.example");
  await fillSeo(tx, org, lilaSite, today, 9);
  await attach(lila, "search_console", "sc-domain:lila.example", lilaSite);

  await tx.query(
    "update hub.client_contacts set gets_reports = true where organization_id = $1 and client_id = any($2::uuid[]) and email <> ''",
    [org, [barowo, agent, fala]],
  );
  const { from, to } = lastPeriod("week", today);
  await tx.query(
    `insert into hub.reports (organization_id, client_id, period_from, period_to, note, organic_reach, new_clients) values ($1, $2, $3, $4, $5, 3180, 4)`,
    [org, barowo, from, to, "Najlepiej działała kampania weselna. W tym tygodniu dokładamy do niej nową rolkę z realizacji."],
  );
  return true;
}
