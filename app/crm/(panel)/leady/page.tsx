import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsView } from "@/components/crm/leads";
import { getCrmLeads } from "@/lib/crm/queries";

export const metadata: Metadata = { title: "Leady" };

export default async function LeadsPage() {
  const leads = await getCrmLeads();
  return (
    <Suspense>
      <LeadsView leads={leads} />
    </Suspense>
  );
}
