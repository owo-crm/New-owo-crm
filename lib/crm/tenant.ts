import "server-only";
import { getDb, one } from "@/lib/db";

/**
 * CRM na domenie klienta: domena → firma (przez publiczny klucz kanału formularza).
 * Każdy nowy klient = nowa linia tutaj (i domena podpięta w Railway). Na naszej domenie — Adam (domyślnie).
 */
const ADAM_KEY = process.env.CRM_INTAKE_KEY || "baf24db7-6075-4ef8-b1cc-586341f44fea";
export const CRM_TENANTS: Record<string, string> = {
  "agentwkapeluszu.pl": ADAM_KEY,
};

export async function crmOrganizationForHost(host: string | null) {
  const h = (host || "").toLowerCase().split(":")[0].replace(/^www\./, "");
  const key = CRM_TENANTS[h] ?? ADAM_KEY;
  const row = await one<{ organization_id: string }>(
    getDb(),
    "select organization_id from public.channels where public_key = $1",
    [key],
  );
  return row?.organization_id ?? null;
}
