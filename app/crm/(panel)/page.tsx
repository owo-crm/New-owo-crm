import type { Metadata } from "next";
import { CampaignsView } from "@/components/crm/campaigns";
import { getAdAccounts, getStats } from "@/lib/crm/queries";
import { warsawToday } from "@/lib/format";

export const metadata: Metadata = { title: "Kampanie" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const raw = (await searchParams).m;
  const now = warsawToday().slice(0, 7);
  const month = raw && /^\d{4}-\d{2}$/.test(raw) && raw <= now ? raw : now;
  const [stats, { accounts }] = await Promise.all([getStats(month), getAdAccounts()]);
  return <CampaignsView stats={stats} accounts={accounts.filter((a) => a.platform !== "manual").length} />;
}
