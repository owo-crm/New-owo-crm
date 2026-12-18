import "server-only";
import { withOrg } from "@/lib/db/user";
import { addMonths } from "@/lib/format";

/** Данные новой CRM Адама (/crm). Схема старой OWO CRM: leads, lead_events, lead_tasks, ad_*. */

export type Platform = "meta" | "google" | "manual";
export type Campaign = {
  platform: Platform;
  campaign_id: string;
  campaign_name: string;
  spend_grosze: number;
  impressions: number;
  clicks: number;
  platform_leads: number;
  crm_leads: number;
  won: number;
};
export type AdsReport = {
  spend_grosze: number;
  impressions: number;
  clicks: number;
  crm_leads: number;
  won: number;
  unmatched_leads: number;
  campaigns: Campaign[];
};
export type Stats = {
  /** Период: YYYY-MM или «7»/«31» (дней). */
  month: string;
  from: string;
  to: string;
  report: AdsReport;
  prev: AdsReport;
  /** Все заявки за месяц по дням (YYYY-MM-DD → число), включая не из рекламы. */
  daily: { day: string; n: number }[];
  /** Откуда пришли заявки за месяц. */
  sources: { label: string; n: number }[];
  leadsTotal: number;
  leadsPrev: number;
  /** Заработано с лидов «Grosze zarobione», созданных в периоде (гроши). */
  earned: number;
  /** Реклама по дням: расходы, показы, клики (из ad_spend). */
  adDaily: { day: string; spend_grosze: number; impressions: number; clicks: number; platform_leads: number }[];
  /** Страницы сайта, с которых пришли заявки (custom_fields.strona_wejscia). */
  pages: { label: string; n: number }[];
  /** Заявки по часам суток (0–23, Варшава). */
  hours: { h: number; n: number }[];
  /** Google Search Console: widoczność strony (null — strona nie podłączona). */
  seo: SeoSummary | null;
};

export type SeoTotals = { clicks: number; impressions: number; position: number | null };
export type SeoSummary = {
  cur: SeoTotals;
  prev: SeoTotals;
  /** Do którego dnia SC ma już dane (opóźnienie 2–3 dni). */
  lastDay: string | null;
  status: import("@/lib/ads/search-console").SeoStatus | null;
  error: string | null;
};

const EMPTY: AdsReport = { spend_grosze: 0, impressions: 0, clicks: 0, crm_leads: 0, won: 0, unmatched_leads: 0, campaigns: [] };

/** Период: месяц (YYYY-MM) или последние N дней (включая сегодня). Сравнение — с таким же периодом перед ним. */
export function periodRange(period: string, today: string) {
  if (/^\d+$/.test(period)) {
    const n = Number(period);
    const add = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 864e5).toISOString().slice(0, 10);
    const to = add(today, 1);
    const from = add(to, -n);
    return { from, to, prevFrom: add(from, -n) };
  }
  const from = `${period}-01`;
  return { from, to: addMonths(from, 1), prevFrom: addMonths(from, -1) };
}

export function getStats(period: string, today: string): Promise<Stats> {
  const { from, to, prevFrom } = periodRange(period, today);
  const month = period;
  return withOrg(async (tx, { organization }) => {
    const org = organization.id;
    const report = async (a: string, b: string) => {
      const { rows } = await tx.query<{ d: AdsReport }>("select public.ads_report($1,$2::date,$3::date) as d", [org, a, b]);
      return { ...EMPTY, ...rows[0]?.d };
    };
    const range = `l.organization_id=$1 and l.deleted_at is null
      and l.created_at >= ($2::date::timestamp at time zone 'Europe/Warsaw')
      and l.created_at < ($3::date::timestamp at time zone 'Europe/Warsaw')`;
    const [cur, prev, daily, sources, totals, adDaily, pages, hours, seoAcc, seoAgg] = await Promise.all([
      report(from, to),
      report(prevFrom, from),
      tx.query<{ day: string; n: number }>(
        `select to_char((l.created_at at time zone 'Europe/Warsaw')::date, 'YYYY-MM-DD') as day, count(*)::int as n
           from public.leads l where ${range} group by 1 order by 1`,
        [org, from, to],
      ),
      tx.query<{ label: string; n: number }>(
        `select coalesce(nullif(l.utm->>'source',''), nullif(l.source_label,''), 'inne') as label, count(*)::int as n
           from public.leads l where ${range} group by 1 order by 2 desc limit 6`,
        [org, from, to],
      ),
      tx.query<{ cur: number; prev: number; earned: number }>(
        `select coalesce(sum(l.budget_grosze) filter (where l.created_at >= ($3::date::timestamp at time zone 'Europe/Warsaw')
                   and exists (select 1 from public.pipeline_stages st where st.organization_id=l.organization_id and st.key=l.stage_key and st.kind='won')), 0)::bigint as earned,
                count(*) filter (where l.created_at >= ($3::date::timestamp at time zone 'Europe/Warsaw'))::int as cur,
                count(*) filter (where l.created_at < ($3::date::timestamp at time zone 'Europe/Warsaw'))::int as prev
           from public.leads l
          where l.organization_id=$1 and l.deleted_at is null
            and l.created_at >= ($2::date::timestamp at time zone 'Europe/Warsaw')
            and l.created_at < ($4::date::timestamp at time zone 'Europe/Warsaw')`,
        [org, prevFrom, from, to],
      ),
      tx.query<{ day: string; spend_grosze: string; impressions: string; clicks: string; platform_leads: string }>(
        `select to_char(s.date, 'YYYY-MM-DD') as day, sum(s.spend_grosze) as spend_grosze, sum(s.impressions) as impressions,
                sum(s.clicks) as clicks, sum(s.platform_leads) as platform_leads
           from public.ad_spend s where s.organization_id=$1 and s.date >= $2::date and s.date < $3::date group by 1 order by 1`,
        [org, from, to],
      ),
      tx.query<{ label: string; n: number }>(
        `select coalesce(nullif(l.custom_fields->>'strona_wejscia',''), 'nieznana') as label, count(*)::int as n
           from public.leads l where ${range} group by 1 order by 2 desc limit 8`,
        [org, from, to],
      ),
      tx.query<{ h: number; n: number }>(
        `select extract(hour from l.created_at at time zone 'Europe/Warsaw')::int as h, count(*)::int as n
           from public.leads l where ${range} group by 1 order by 1`,
        [org, from, to],
      ),
      tx.query<{ status: SeoSummary["status"]; last_error: string | null }>(
        `select seo_status as status, last_error from public.ad_accounts
          where organization_id=$1 and platform='search_console' and status='active' order by created_at limit 1`,
        [org],
      ),
      // Pozycja ważona wyświetleniami — jak „średnia pozycja” w raporcie SC.
      tx.query<{ cur: boolean; clicks: string; impressions: string; position: string | null; last_day: string | null }>(
        `select d.date >= $3::date as cur, sum(d.clicks) as clicks, sum(d.impressions) as impressions,
                round(sum(d.position * d.impressions) / nullif(sum(d.impressions) filter (where d.position is not null), 0), 1) as position,
                to_char(max(d.date), 'YYYY-MM-DD') as last_day
           from public.seo_daily d
          where d.organization_id=$1 and d.date >= $2::date and d.date < $4::date group by 1`,
        [org, prevFrom, from, to],
      ),
    ]);
    const seoTotals = (isCur: boolean): SeoTotals => {
      const r = seoAgg.rows.find((x) => x.cur === isCur);
      return { clicks: Number(r?.clicks ?? 0), impressions: Number(r?.impressions ?? 0), position: r?.position == null ? null : Number(r.position) };
    };
    const seoRow = seoAcc.rows[0];
    return {
      month,
      from,
      to,
      report: cur,
      prev,
      daily: daily.rows,
      sources: sources.rows,
      leadsTotal: totals.rows[0]?.cur ?? 0,
      leadsPrev: totals.rows[0]?.prev ?? 0,
      earned: Number(totals.rows[0]?.earned ?? 0),
      adDaily: adDaily.rows.map((r) => ({
        day: r.day,
        spend_grosze: Number(r.spend_grosze),
        impressions: Number(r.impressions),
        clicks: Number(r.clicks),
        platform_leads: Number(r.platform_leads),
      })),
      pages: pages.rows,
      hours: hours.rows,
      seo: seoRow
        ? {
            cur: seoTotals(true),
            prev: seoTotals(false),
            lastDay: seoAgg.rows.find((x) => x.cur)?.last_day ?? null,
            status: seoRow.status && !("error" in seoRow.status && seoRow.status.error) ? seoRow.status : null,
            error: seoRow.last_error,
          }
        : null,
    };
  });
}

export type CrmLead = {
  id: string;
  client_name: string;
  phone_e164: string | null;
  email: string | null;
  source: string;
  created_at: string;
  first_response_at: string | null;
  open_tasks: number;
  closed: boolean;
  stage_key: string;
  budget_grosze: number | null;
};

/** Список заявок: новые без ответа — сверху. Спам/отказы (kind=lost) скрыты. */
export function getCrmLeads(): Promise<CrmLead[]> {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<CrmLead>(
      `select l.id, l.client_name, l.phone_e164, l.email,
              coalesce(nullif(l.utm->>'source',''), nullif(l.source_label,''), 'strona') as source,
              l.created_at, l.first_response_at,
              (select count(*)::int from public.lead_tasks t
                 where t.organization_id=l.organization_id and t.lead_id=l.id and t.done_at is null) as open_tasks,
              (st.kind = 'won') as closed, l.stage_key, l.budget_grosze
         from public.leads l
         join public.pipeline_stages st on st.organization_id=l.organization_id and st.key=l.stage_key
        where l.organization_id=$1 and l.deleted_at is null and st.kind <> 'lost'
        order by (l.first_response_at is null and st.kind='open') desc, l.created_at desc
        limit 500`,
      [organization.id],
    );
    return rows;
  });
}

export type AdAccount = {
  id: string;
  platform: Platform | "search_console";
  external_id: string | null;
  name: string;
  status: string;
  last_synced_at: string | null;
  last_error: string | null;
};

export type AdBalanceRow = {
  name: string;
  balance_at: string | null;
  balance: (import("@/lib/ads/platforms").AdBalance & { error?: undefined }) | { error: string } | null;
};
/** Balans kont Meta (z ostatniego pobrania, co godzinę). */
export function getAdBalances() {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<AdBalanceRow>(
      "select name, balance, balance_at from public.ad_accounts where organization_id=$1 and platform='meta' and status='active' and balance is not null order by created_at",
      [organization.id],
    );
    return rows;
  });
}

export function getAdAccounts() {
  return withOrg(async (tx, { organization, user }) => {
    const { rows } = await tx.query<AdAccount>(
      "select id, platform, external_id, name, status, last_synced_at, last_error from public.ad_accounts where organization_id=$1 order by created_at",
      [organization.id],
    );
    return {
      accounts: rows,
      canEdit: ["owner", "admin"].includes(organization.role),
      email: user.email,
      orgName: organization.name,
    };
  });
}
