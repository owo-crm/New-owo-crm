import type { Metadata } from "next";
import { SettingsView } from "@/components/crm/settings";
import { getAdAccounts } from "@/lib/crm/queries";
import { vapidPublicKey } from "@/lib/notify/vapid";
import { googleConfigured, metaConfigured } from "@/lib/ads/platforms";
import { searchConsoleConfigured } from "@/lib/ads/search-console";

export const metadata: Metadata = { title: "Ustawienia" };

export default async function SettingsPage() {
  const data = await getAdAccounts();
  return <SettingsView {...data} metaReady={metaConfigured(process.env)} googleReady={googleConfigured(process.env)} scReady={searchConsoleConfigured(process.env)} scEmail={process.env.GOOGLE_SC_CLIENT_EMAIL ?? ""} pushKey={await vapidPublicKey()} pushReady={process.env.OUTBOUND_NOTIFICATIONS_ENABLED === "true"} />;
}
