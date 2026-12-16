import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CrmLogin } from "@/components/crm/login";
import { getCurrentUser, getOrganizations } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Logowanie" };

export default async function CrmLoginPage({ searchParams }: { searchParams: Promise<{ brak?: string }> }) {
  const noOrg = (await searchParams).brak === "firmy";
  if (!noOrg && (await getCurrentUser()) && (await getOrganizations()).length) redirect("/crm");
  return <CrmLogin noOrg={noOrg} />;
}
