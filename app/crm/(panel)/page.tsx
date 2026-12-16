import type { Metadata } from "next";
import { CampaignsView } from "@/components/crm/campaigns";
import { getAdAccounts, getAdBalances, getStats } from "@/lib/crm/queries";
import { warsawToday } from "@/lib/format";

export const metadata: Metadata = { title: "Kampanie" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ m?: string; p?: string }> }) {
  const { m: raw, p } = await searchParams;
  const today = warsawToday();
  const now = today.slice(0, 7);
  const period = p === "7" || p === "31" ? p : raw && /^\d{4}-\d{2}$/.test(raw) && raw <= now ? raw : now;
  const [stats, { accounts }, balances] = await Promise.all([getStats(period, today), getAdAccounts(), getAdBalances()]);
  return <CampaignsView stats={stats} accounts={accounts.filter((a) => a.platform !== "manual").length} balances={balances} />;
}
