import type { Metadata } from "next";
import { SettingsView } from "@/components/crm/settings";
import { getAdAccounts } from "@/lib/crm/queries";
import { vapidPublicKey } from "@/lib/notify/vapid";
import { googleConfigured, metaConfigured } from "@/lib/ads/platforms";
import { searchConsoleConfigured } from "@/lib/ads/search-console";
import { googleOAuthConfigured } from "@/lib/ads/google-oauth";
import { requireOrganization } from "@/lib/auth/session";
import { asService, getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Ustawienia" };

export default async function SettingsPage() {
  const data = await getAdAccounts();
  const { organization } = await requireOrganization();
  const google = await asService(getDb(), (tx) =>
    tx.query<{ email: string | null }>("select email from public.google_connections where organization_id = $1", [organization.id]),
  ).catch(() => ({ rows: [] as { email: string | null }[] }));
  const googleEmail = google.rows[0] ? google.rows[0].email || "konto Google" : "";
  return <SettingsView {...data} metaReady={metaConfigured(process.env)} googleReady={googleConfigured(process.env)} scReady={searchConsoleConfigured(process.env)} scEmail={process.env.GOOGLE_SC_CLIENT_EMAIL ?? ""} googleOAuthReady={googleOAuthConfigured(process.env)} googleEmail={googleEmail} pushKey={await vapidPublicKey()} pushReady={process.env.OUTBOUND_NOTIFICATIONS_ENABLED === "true"} />;
}
