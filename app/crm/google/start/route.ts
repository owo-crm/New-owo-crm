import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { requireOrganization } from "@/lib/auth/session";
import { googleAuthUrl, googleOAuthConfigured } from "@/lib/ads/google-oauth";

const STATE_COOKIE = "owo_g_state";

// Start logowania Google (Search Console). Tylko właściciel/admin firmy.
export async function GET() {
  const { organization } = await requireOrganization();
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/crm/ustawienia?google=${q}` } });
  if (!["owner", "admin"].includes(organization.role)) return back("forbidden");
  if (!googleOAuthConfigured(process.env)) return back("notconfigured");
  const host = (await headers()).get("host") ?? "";
  const state = `${randomBytes(18).toString("base64url")}.${organization.id}`;
  (await cookies()).set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/crm/google",
    maxAge: 600,
  });
  return new Response(null, {
    status: 303,
    headers: { Location: googleAuthUrl(process.env, `https://${host}/crm/google/callback`, state) },
  });
}
