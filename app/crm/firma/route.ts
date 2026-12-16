import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { ORG_COOKIE } from "@/lib/auth/session";
import { crmOrganizationForHost } from "@/lib/crm/tenant";

// Ustawia firmę CRM zgodną z domeną (żeby telefon i komputer zawsze widziały te same dane).
export async function GET(req: Request) {
  const org = await crmOrganizationForHost((await headers()).get("host"));
  const back = new URL("/crm", req.url);
  if (!org) return NextResponse.redirect(new URL("/crm/logowanie", req.url));
  (await cookies()).set(ORG_COOKIE, org, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.redirect(back);
}
