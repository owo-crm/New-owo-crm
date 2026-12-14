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
  properties: { id: string; title: string; city: string | null; district: string | null }[];
};

/** Dane zgłoszenia ze strony (formularz/kreator) i obiekty, o które pytał klient. */
export function getLeadIntake(leadId: string) {
  return withOrg(async (tx, { organization }): Promise<LeadIntake> => {
    const { rows } = await tx.query<{
      custom_fields: Record<string, unknown> | null;
      page_url: string | null;
    }>("select custom_fields, page_url from public.leads where organization_id=$1 and id=$2", [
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
      properties: props,
    };
  });
}
