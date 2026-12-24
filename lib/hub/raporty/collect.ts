import { asService, one, type Database, type Queryable } from "../../db/core.ts";
import { addDays } from "../calendar.ts";
import { kindOf, type Period } from "../poczta/reports.ts";
import {
  periodDays, previousPeriod, type AdSum, type AdsKey, type AdsSource, type Coverage, type Problem, type ReportData, type SeoSource,
} from "./report.ts";

/**
 * Собирает цифры рапорта из того, что уже загрузили «Połączenia» (решение 077). Сам наружу не ходит.
 * Работает от имени сервера: цифры лежат в фирме CRM клиента, куда партнёры не входят. Поэтому фирма Hub
 * стоит в каждом запросе, а вызывающий обязан сначала пройти requireHub().
 */
type Account = {
  id: string; platform: AdsKey | "search_console"; currency: string; active: boolean; error: string | null;
  /** День по Варшаве, до которого данные точно загружены, и последний день с цифрами. */
  covered: string | null; last: string | null;
};

export async function collectReport(db: Database, organizationId: string, clientId: string, period: Period): Promise<ReportData | null> {
  const kind = kindOf(period) === "month" ? "month" : "week";
  const before = previousPeriod(period, kind);
  return asService(db, async (tx) => {
    const client = await one<{ crm: string | null; crmFrom: string | null }>(
      tx,
      `select c.crm_organization_id as crm, (o.created_at at time zone 'Europe/Warsaw')::date as "crmFrom"
         from hub.clients c left join public.organizations o on o.id = c.crm_organization_id
        where c.organization_id = $1 and c.id = $2`,
      [organizationId, clientId],
    );
    if (!client) return null;
    const accounts = await listAccounts(tx, organizationId, clientId, client.crm, period, before);
    const ads: AdsSource[] = [];
    for (const key of ["meta", "google"] as const) {
      const own = accounts.filter((a) => a.platform === key);
      if (own.length) ads.push(await readAds(tx, key, own, period, before));
    }
    const seo = await readSeo(tx, accounts.filter((a) => a.platform === "search_console"), period, before);

    const crm = client.crm ? await readCrm(tx, client.crm, period, before) : null;
    const known = ads.filter((a) => a.cur);
    const platform = (which: "cur" | "prev") => (known.length && known.every((a) => a[which]) ? known.reduce((n, a) => n + a[which]!.leads, 0) : null);
    // CRM видит заявки из рекламы → считаем по ней, как в самой CRM. Основа одна для обоих периодов, иначе сравнение ложное.
    const useCrm = Boolean(crm && crm.adLeads.cur + crm.adLeads.prev > 0);
    const compare = ads.every((a) => a.coverage === "full" && a.prev);
    return {
      period, ads, seo, manualSpend: await hasManualSpend(tx, client.crm, period),
      leads: useCrm
        ? { basis: "crm", cur: known.length ? crm!.adLeads.cur : null, prev: known.length && compare ? crm!.adLeads.prev : null, daily: known.length ? crm!.daily : [] }
        : { basis: "platform", cur: platform("cur"), prev: compare ? platform("prev") : null, daily: byDay(known) },
      newClients: crm && { cur: crm.won.cur, prev: client.crmFrom && client.crmFrom <= before.from ? crm.won.prev : null },
    };
  });
}

/** Есть CRM → все её аккаунты (и подключённые раньше, чем появился Hub). Нет CRM → только привязанные к клиенту. */
async function listAccounts(tx: Queryable, organizationId: string, clientId: string, crm: string | null, period: Period, before: Period) {
  const { rows } = await tx.query<Account>(
    `select a.id, a.platform, a.currency, a.status = 'active' as active, a.last_error as error,
            -- last_synced_at обновляется и при ошибке загрузки. Тогда верим только времени записи самих цифр.
            (case when a.last_error is null then a.last_synced_at
                  when a.platform = 'search_console' then (select max(updated_at) from public.seo_daily where ad_account_id = a.id)
                  else (select max(updated_at) from public.ad_spend where ad_account_id = a.id) end at time zone 'Europe/Warsaw')::date as covered,
            (select max(date) from public.seo_daily where ad_account_id = a.id) as last
       from public.ad_accounts a
      where a.platform in ('meta', 'google', 'search_console')
        and ((a.organization_id = $3 and $3 is not null)
             or exists (select 1 from hub.client_sources s where s.organization_id = $1 and s.client_id = $2 and s.ad_account_id = a.id))
        and (a.status = 'active'
             or exists (select 1 from public.ad_spend s where s.ad_account_id = a.id and s.date between $4 and $5)
             or exists (select 1 from public.seo_daily s where s.ad_account_id = a.id and s.date between $4 and $5))
      order by a.created_at, a.id`,
    [organizationId, clientId, crm, before.from, period.to],
  );
  return rows;
}

async function hasManualSpend(tx: Queryable, crm: string | null, p: Period) {
  if (!crm) return false;
  return Boolean(await one(
    tx,
    `select 1 from public.ad_spend s join public.ad_accounts a on a.id = s.ad_account_id
      where a.organization_id = $1 and a.platform = 'manual' and s.spend_grosze > 0
        and s.date between date_trunc('month', $2::date)::date and $3::date limit 1`,
    [crm, p.from, p.to],
  ));
}

const none = (problem: Problem, detail: string | null = null) => ({ coverage: "none" as Coverage, problem, detail, until: null });

/** Насколько полны данные аккаунтов. Решает худший: сумма без одного аккаунта неполная. */
function coverage(accounts: Account[], period: Period) {
  let result: { coverage: Coverage; problem: Problem | null; detail: string | null; until: string | null } = { coverage: "full", problem: null, detail: null, until: null };
  const rank = { full: 0, partial: 1, none: 2 };
  for (const a of accounts) {
    if (a.covered && a.covered > period.to) continue;
    const problem: Problem = a.error ? "error" : a.covered ? "stale" : "never";
    // День загрузки сам ещё не полный: цифры верны до вчерашнего.
    const until = a.covered ? addDays(a.covered, -1) : null;
    const next = until && until >= period.from ? { coverage: "partial" as Coverage, problem, detail: a.error, until } : none(problem, a.error);
    if (rank[next.coverage] > rank[result.coverage] || (next.until && result.until && next.until < result.until)) result = next;
  }
  return result;
}

const SUMS = `coalesce(sum(spend_grosze), 0)::float8 as spend, coalesce(sum(impressions), 0)::float8 as impressions,
              coalesce(sum(clicks), 0)::float8 as clicks, coalesce(sum(platform_leads), 0)::float8 as leads`;

async function readAds(tx: Queryable, key: AdsKey, accounts: Account[], period: Period, before: Period): Promise<AdsSource> {
  const state = coverage(accounts, period);
  const empty: AdsSource = { key, currency: accounts[0].currency, cur: null, prev: null, daily: [], campaigns: [], ...state };
  if (state.coverage === "none") return empty;
  // Разные валюты внутри одной платформы не складываем: берём первую, об остальных предупреждаем.
  const own = accounts.filter((a) => a.currency === accounts[0].currency);
  const ids = own.map((a) => a.id);
  const sum = (p: Period) =>
    one<AdSum & { rows: number }>(tx, `select ${SUMS}, count(*)::int as rows from public.ad_spend where ad_account_id = any($1::uuid[]) and date between $2 and $3`, [ids, p.from, p.to]);
  const { rows: daily } = await tx.query<{ day: string } & AdSum>(
    `select date as day, ${SUMS} from public.ad_spend where ad_account_id = any($1::uuid[]) and date between $2 and $3 group by date order by date`,
    [ids, period.from, period.to],
  );
  const { rows: campaigns } = await tx.query<{ name: string } & AdSum>(
    `select max(campaign_name) as name, ${SUMS} from public.ad_spend where ad_account_id = any($1::uuid[]) and date between $2 and $3
      group by ad_account_id, campaign_id having sum(spend_grosze) > 0 or sum(impressions) > 0 order by sum(spend_grosze) desc, 1`,
    [ids, period.from, period.to],
  );
  const pick = ({ spend, impressions, clicks, leads }: AdSum): AdSum => ({ spend, impressions, clicks, leads });
  const covered = { from: period.from, to: state.until ?? period.to };
  const [cur, prev] = [(await sum(covered))!, (await sum(before))!];
  const by = new Map(daily.map((d) => [d.day, d]));
  return {
    ...empty, ...(own.length < accounts.length && { coverage: "partial" as Coverage, problem: "currency" as Problem }),
    cur: pick(cur),
    // Пустой прошлый период чаще всего значит «ещё не загружали», а не «тратили ноль»: не сравниваем.
    prev: prev.rows ? pick(prev) : null,
    daily: periodDays(covered).map((day) => ({ day, ...(by.has(day) ? pick(by.get(day)!) : { spend: 0, impressions: 0, clicks: 0, leads: 0 }) })),
    campaigns: campaigns.map((c) => ({ name: c.name, ...pick(c) })),
  };
}

/** Google отдаёт цифры поиска через 2–3 дня: в понедельник конца прошлой недели ещё нет. Это не ошибка, но в рапорте написано. */
const GOOGLE_DELAY = 4;

async function readSeo(tx: Queryable, accounts: Account[], period: Period, before: Period): Promise<SeoSource> {
  const base = { key: "search_console" as const, cur: null, prev: null, daily: [] };
  if (!accounts.length) return { ...base, ...none("notConnected") };
  let state = coverage(accounts, period);
  if (state.coverage === "full") {
    const settled = accounts.every((a) => a.covered! >= addDays(period.to, GOOGLE_DELAY) || (a.last && a.last >= period.to));
    if (!settled) {
      const until = accounts.map((a) => a.last ?? "").sort()[0];
      state = until >= period.from ? { coverage: "partial", problem: "delay", detail: null, until } : none("delay");
    }
  }
  if (state.coverage === "none") return { ...base, ...state };
  const ids = accounts.map((a) => a.id);
  const until = state.until ?? period.to;
  const sum = (p: Period) =>
    one<{ clicks: number; impressions: number; position: number | null; rows: number }>(
      tx,
      `select coalesce(sum(clicks), 0)::float8 as clicks, coalesce(sum(impressions), 0)::float8 as impressions, count(*)::int as rows,
              (sum(position * impressions) / nullif(sum(impressions) filter (where position is not null), 0))::float8 as position
         from public.seo_daily where ad_account_id = any($1::uuid[]) and date between $2 and $3`,
      [ids, p.from, p.to],
    );
  const [cur, prev] = [(await sum({ from: period.from, to: until }))!, (await sum(before))!];
  const { rows } = await tx.query<{ day: string; clicks: number; impressions: number }>(
    `select date as day, sum(clicks)::float8 as clicks, sum(impressions)::float8 as impressions from public.seo_daily
      where ad_account_id = any($1::uuid[]) and date between $2 and $3 group by date`,
    [ids, period.from, until],
  );
  const by = new Map(rows.map((r) => [r.day, r]));
  return {
    ...base, ...state,
    cur: { clicks: cur.clicks, impressions: cur.impressions, position: cur.position },
    prev: prev.rows && state.coverage === "full" ? { clicks: prev.clicks, impressions: prev.impressions, position: prev.position } : null,
    daily: periodDays({ from: period.from, to: until }).map((day) => by.get(day) ?? { day, clicks: 0, impressions: 0 }),
  };
}

/** Дни, за которые цифры есть у всех загруженных источников: иначе день без одного из них выглядел бы слабым. */
function byDay(ads: AdsSource[]) {
  if (!ads.length) return [];
  const [first, ...rest] = ads;
  return first.daily.flatMap(({ day, leads }) => {
    const others = rest.map((a) => a.daily.find((d) => d.day === day));
    return others.every(Boolean) ? [{ day, leads: others.reduce((n, d) => n + d!.leads, leads) }] : [];
  });
}

/**
 * Заявки из рекламы по правилу ads_report в CRM (utm_campaign = название или id кампании с расходом за период),
 * но по дням. И клиенты, которые в этом периоде перешли на этап «wygrane».
 */
async function readCrm(tx: Queryable, crm: string, period: Period, before: Period) {
  const byDate = async (p: Period) => {
    const { rows } = await tx.query<{ day: string; leads: number }>(
      `with campaigns as (
         select lower(campaign_name) as key from public.ad_spend where organization_id = $1 and date between $2 and $3
         union select lower(campaign_id) from public.ad_spend where organization_id = $1 and date between $2 and $3)
       select (l.created_at at time zone 'Europe/Warsaw')::date as day, count(*)::int as leads from public.leads l
        where l.organization_id = $1 and l.deleted_at is null and lower(l.utm->>'campaign') in (select key from campaigns where key <> '')
          and (l.created_at at time zone 'Europe/Warsaw')::date between $2::date and $3::date
        group by 1`,
      [crm, p.from, p.to],
    );
    const found = new Map(rows.map((r) => [r.day, r.leads]));
    return periodDays(p).map((day) => ({ day, leads: found.get(day) ?? 0 }));
  };
  const won = async (p: Period) =>
    (await one<{ won: number }>(
      tx,
      `select count(*)::int as won from public.leads l
         join public.pipeline_stages st on st.organization_id = l.organization_id and st.key = l.stage_key and st.kind = 'won'
        where l.organization_id = $1 and l.deleted_at is null
          and (coalesce((select max(e.created_at) from public.lead_events e
                          where e.organization_id = l.organization_id and e.lead_id = l.id and e.type = 'stage_changed'), l.created_at)
               at time zone 'Europe/Warsaw')::date between $2::date and $3::date`,
      [crm, p.from, p.to],
    ))!.won;
  const [cur, prev] = [await byDate(period), await byDate(before)];
  const total = (days: { leads: number }[]) => days.reduce((n, d) => n + d.leads, 0);
  return { daily: cur, adLeads: { cur: total(cur), prev: total(prev) }, won: { cur: await won(period), prev: await won(before) } };
}
