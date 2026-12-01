import "server-only";
import { withOrg } from "@/lib/db/user";

export type CabinetOrder = { id: string; title: string; amount_grosze: number; status: string };

/** Дополнительные данные карточки клиента: контактное лицо, заказы, когда лид вошёл на этап. */
export function getCabinetLeadData(leadId: string, agencyClientId: string | null) {
  return withOrg(async (tx, { organization }) => {
    const details = await tx.query<{ contact_name: string | null }>(
      "select contact_name from public.agency_lead_details where organization_id=$1 and lead_id=$2",
      [organization.id, leadId],
    );
    const orders = agencyClientId
      ? (
          await tx.query<CabinetOrder>(
            `select id, title, amount_grosze::int as amount_grosze, status from public.agency_orders
              where organization_id=$1 and client_id=$2 order by period_month desc, created_at desc limit 5`,
            [organization.id, agencyClientId],
          )
        ).rows
      : null;
    const client = agencyClientId
      ? ((
          await tx.query<{
            id: string;
            client_org_id: string | null;
            started_at: string | null;
            status: string;
            org_name: string | null;
          }>(
            "select id, client_org_id, started_at::text, status, (select o.name from public.organizations o where o.id = client_org_id) as org_name from public.agency_clients where organization_id=$1 and id=$2",
            [organization.id, agencyClientId],
          )
        ).rows[0] ?? null)
      : null;
    const stages = await tx.query<{ stage: string; created_at: string }>(
      `select payload->'patch'->>'stage_key' as stage, created_at from public.lead_events
        where organization_id=$1 and lead_id=$2 and type='stage_changed' order by created_at`,
      [organization.id, leadId],
    );
    const entered: Record<string, string> = {};
    for (const r of stages.rows) if (r.stage) entered[r.stage] = r.created_at;
    return { contactName: details.rows[0]?.contact_name ?? null, orders, entered, client };
  });
}
