import "server-only";
import { withOrg } from "@/lib/db/user";
import { listProperties, type PropertyInput } from "./properties";

export function getProperties(q: string, publication?: "draft" | "published" | "unpublished") {
  return withOrg((tx, { organization }) =>
    listProperties(tx, organization.id, { q: q || undefined, publication }),
  );
}

export type PropertyRow = PropertyInput & {
  id: string;
  publication_status: "draft" | "published" | "unpublished";
  price_grosze: string | null;
  area_m2: string | null;
  media: { id: string; alt_text: string | null; is_cover: boolean }[];
};

export function getProperty(id: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<PropertyRow>(
      "select * from public.properties where organization_id=$1 and id=$2 and deleted_at is null",
      [organization.id, id],
    );
    const row = rows[0];
    if (!row) return null;
    const { rows: media } = await tx.query<PropertyRow["media"][number]>(
      `select id, alt_text, is_cover from public.property_media
        where organization_id=$1 and property_id=$2 order by is_cover desc, position, created_at`,
      [organization.id, id],
    );
    return { ...row, media };
  });
}

/** Zawartość zdjęcia (tylko członek firmy; RLS). */
export function getPhotoFile(mediaId: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<{ storage_key: string; content_type: string }>(
      `select f.storage_key, f.content_type from public.property_media m
         join public.files f on f.organization_id=m.organization_id and f.id=m.file_id
        where m.organization_id=$1 and m.id=$2 and f.storage='s3' and f.deleted_at is null`,
      [organization.id, mediaId],
    );
    return rows[0] ?? null;
  });
}

export type LeadIntake = {
  custom: Record<string, unknown>;
  pageUrl: string | null;
  utm: Record<string, string>;
  properties: { id: string; title: string; city: string | null; district: string | null }[];
};

/** Dane zgłoszenia ze strony (formularz/kreator) i obiekty, o które pytał klient. */
export function getLeadIntake(leadId: string) {
  return withOrg(async (tx, { organization }): Promise<LeadIntake> => {
    const { rows } = await tx.query<{
      custom_fields: Record<string, unknown> | null;
      page_url: string | null;
      utm: Record<string, string> | null;
    }>("select custom_fields, page_url, utm from public.leads where organization_id=$1 and id=$2", [
      organization.id,
      leadId,
    ]);
    const { rows: props } = await tx.query<LeadIntake["properties"][number]>(
      `select p.id, p.title, p.city, p.district from public.lead_property_interests i
         join public.properties p on p.id=i.property_id and p.deleted_at is null
        where i.organization_id=$1 and i.lead_id=$2 order by i.created_at`,
      [organization.id, leadId],
    );
    return {
      custom: rows[0]?.custom_fields ?? {},
      pageUrl: rows[0]?.page_url ?? null,
      utm: rows[0]?.utm ?? {},
      properties: props,
    };
  });
}

export type AgentDash = {
  callback: {
    id: string;
    name: string;
    phone: string | null;
    topic: string | null;
    created_at: string;
  }[];
  funnel: { key: string; label: string; n: number }[];
  wonMonth: number;
  commissionMonthGrosze: number;
  lostMonth: number;
  sources: { label: string; leads: number; won: number }[];
};

/** Pulpit agenta: kto czeka na oddzwonienie, lejek po etapach, wyniki miesiąca. */
export function getAgentDash() {
  return withOrg(async (tx, { organization }): Promise<AgentDash> => {
    const org = organization.id;
    const cb = await tx.query<AgentDash["callback"][number]>(
      `select id, client_name as name, phone_e164 as phone, topic, created_at from public.leads
        where organization_id=$1 and deleted_at is null and stage_key='new' order by created_at limit 6`,
      [org],
    );
    const fn = await tx.query<{ key: string; label: string; n: number }>(
      `select s.key, s.label_pl as label, count(l.id)::int as n
         from public.pipeline_stages s
         left join public.leads l on l.organization_id=s.organization_id and l.stage_key=s.key and l.deleted_at is null
        where s.organization_id=$1 and s.kind='open' group by s.key, s.label_pl, s.position order by s.position`,
      [org],
    );
    const month = `date_trunc('month', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'`;
    const res = await tx.query<{ won: number; lost: number; commission: string }>(
      `select count(*) filter (where s.kind='won')::int as won,
              count(*) filter (where s.kind='lost' and s.key<>'spam')::int as lost,
              coalesce(sum(((l.custom_fields->'closed'->>'value_grosze'))::bigint) filter (where s.kind='won'),0)::text as commission
         from public.leads l join public.pipeline_stages s on s.organization_id=l.organization_id and s.key=l.stage_key
        where l.organization_id=$1 and l.deleted_at is null and l.updated_at >= ${month}`,
      [org],
    );
    const src = await tx.query<{ label: string; leads: number; won: number }>(
      `select coalesce(nullif(l.utm->>'utm_campaign',''), nullif(l.utm->>'utm_source',''), 'bezpośrednio / organicznie') as label,
              count(*)::int as leads, count(*) filter (where s.kind='won')::int as won
         from public.leads l join public.pipeline_stages s on s.organization_id=l.organization_id and s.key=l.stage_key
        where l.organization_id=$1 and l.deleted_at is null and l.stage_key<>'spam' and l.created_at > now() - interval '30 days'
        group by 1 order by 2 desc limit 6`,
      [org],
    );
    const r = res.rows[0];
    return {
      sources: src.rows,
      callback: cb.rows,
      funnel: fn.rows,
      wonMonth: r?.won ?? 0,
      lostMonth: r?.lost ?? 0,
      commissionMonthGrosze: Number(r?.commission ?? 0),
    };
  });
}
