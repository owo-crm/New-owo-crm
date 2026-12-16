import { cookies, headers } from "next/headers";
import { ORG_COOKIE } from "@/lib/auth/session";
import { crmOrganizationForHost } from "@/lib/crm/tenant";

// Ustawia firmę CRM zgodną z domeną (żeby telefon i komputer zawsze widziały te same dane).
// Przekierowanie względne: za proxy Railway req.url ma wewnętrzny adres serwera.
export async function GET() {
  const org = await crmOrganizationForHost((await headers()).get("host"));
  if (!org) return new Response(null, { status: 303, headers: { Location: "/crm/logowanie" } });
  (await cookies()).set(ORG_COOKIE, org, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return new Response(null, { status: 303, headers: { Location: "/crm" } });
}
