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
  month: string;
  report: AdsReport;
  prev: AdsReport;
  /** Все заявки за месяц по дням (YYYY-MM-DD → число), включая не из рекламы. */
  daily: { day: string; n: number }[];
  /** Откуда пришли заявки за месяц. */
  sources: { label: string; n: number }[];
  leadsTotal: number;
  leadsPrev: number;
};

const EMPTY: AdsReport = { spend_grosze: 0, impressions: 0, clicks: 0, crm_leads: 0, won: 0, unmatched_leads: 0, campaigns: [] };

export function getStats(month: string): Promise<Stats> {
  const from = `${month}-01`;
  const to = addMonths(from, 1);
  const prevFrom = addMonths(from, -1);
  return withOrg(async (tx, { organization }) => {
    const org = organization.id;
    const report = async (a: string, b: string) => {
      const { rows } = await tx.query<{ d: AdsReport }>("select public.ads_report($1,$2::date,$3::date) as d", [org, a, b]);
      return { ...EMPTY, ...rows[0]?.d };
    };
    const range = `l.organization_id=$1 and l.deleted_at is null
      and l.created_at >= ($2::date::timestamp at time zone 'Europe/Warsaw')
      and l.created_at < ($3::date::timestamp at time zone 'Europe/Warsaw')`;
    const [cur, prev, daily, sources, totals] = await Promise.all([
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
      tx.query<{ cur: number; prev: number }>(
        `select count(*) filter (where l.created_at >= ($3::date::timestamp at time zone 'Europe/Warsaw'))::int as cur,
                count(*) filter (where l.created_at < ($3::date::timestamp at time zone 'Europe/Warsaw'))::int as prev
           from public.leads l
          where l.organization_id=$1 and l.deleted_at is null
            and l.created_at >= ($2::date::timestamp at time zone 'Europe/Warsaw')
            and l.created_at < ($4::date::timestamp at time zone 'Europe/Warsaw')`,
        [org, prevFrom, from, to],
      ),
    ]);
    return {
      month,
      report: cur,
      prev,
      daily: daily.rows,
      sources: sources.rows,
      leadsTotal: totals.rows[0]?.cur ?? 0,
      leadsPrev: totals.rows[0]?.prev ?? 0,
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
              (st.kind = 'won') as closed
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
  platform: Platform;
  external_id: string | null;
  name: string;
  status: string;
  last_synced_at: string | null;
  last_error: string | null;
};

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
