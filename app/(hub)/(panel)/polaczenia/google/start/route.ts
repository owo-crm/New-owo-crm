import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { googleAuthUrl, googleOAuthConfigured } from "@/lib/ads/google-oauth";
import { GOOGLE_STATE_COOKIE, GOOGLE_STATE_PATH, backToConnections, googleRedirectUri } from "@/lib/hub/google-login";
import { requireHub } from "@/lib/hub/session";

/** Начало входа Google для всего агентства (только чтение Search Console). */
export async function GET() {
  const { userId } = await requireHub();
  if (!googleOAuthConfigured(process.env)) return backToConnections("notconfigured");
  const host = (await headers()).get("host") ?? "";
  // state привязан к человеку: начал один партнёр, закончить чужой ссылкой другой не сможет.
  const state = `${randomBytes(18).toString("base64url")}.${userId}`;
  (await cookies()).set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_STATE_PATH,
    maxAge: 600,
  });
  return new Response(null, { status: 303, headers: { Location: googleAuthUrl(process.env, googleRedirectUri(host), state) } });
}
