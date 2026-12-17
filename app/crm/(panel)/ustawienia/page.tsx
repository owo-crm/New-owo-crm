import type { Metadata } from "next";
import { SettingsView } from "@/components/crm/settings";
import { getAdAccounts } from "@/lib/crm/queries";
import { vapidPublicKey } from "@/lib/notify/vapid";
import { googleConfigured, metaConfigured } from "@/lib/ads/platforms";

export const metadata: Metadata = { title: "Ustawienia" };

export default async function SettingsPage() {
  const data = await getAdAccounts();
  return <SettingsView {...data} metaReady={metaConfigured(process.env)} googleReady={googleConfigured(process.env)} pushKey={await vapidPublicKey()} pushReady={process.env.OUTBOUND_NOTIFICATIONS_ENABLED === "true"} />;
}
