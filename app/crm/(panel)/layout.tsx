import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { CrmShell } from "@/components/crm/shell";
import { getCurrentUser, getOrganizations } from "@/lib/auth/session";
import { withOrg } from "@/lib/db/user";
import { ORG_COOKIE } from "@/lib/auth/session";
import { crmOrganizationForHost } from "@/lib/crm/tenant";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/crm/logowanie");
  const orgs = await getOrganizations();
  if (!orgs.length) redirect("/crm/logowanie?brak=firmy");
  // Firma CRM wynika z domeny, a nie z wyboru zapisanego w danej przeglądarce.
  const tenant = await crmOrganizationForHost((await headers()).get("host"));
  if (tenant) {
    if (!orgs.some((o) => o.id === tenant)) redirect("/crm/logowanie?brak=firmy");
    if ((await cookies()).get(ORG_COOKIE)?.value !== tenant) redirect("/crm/firma");
  }
  const fresh = await withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<{ n: number }>(
      `select count(*)::int as n from public.leads l
         join public.pipeline_stages st on st.organization_id=l.organization_id and st.key=l.stage_key
        where l.organization_id=$1 and l.deleted_at is null and l.first_response_at is null and st.kind='open'`,
      [organization.id],
    );
    return rows[0]?.n ?? 0;
  });
  const name = user.fullName || user.email;
  const jar = await cookies();
  const t = jar.get("crm-theme")?.value;
  const p = jar.get("crm-palette")?.value;
  return (
    <CrmShell
      userName={name}
      newLeads={fresh}
      initialTheme={t === "dark" ? "dark" : "light"}
      initialPalette={p === "mono" || p === "pastel" || p === "ocean" || p === "sage" ? p : "adam"}
    >
      {children}
    </CrmShell>
  );
}
