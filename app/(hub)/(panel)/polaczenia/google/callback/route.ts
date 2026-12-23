import { cookies, headers } from "next/headers";
import { exchangeGoogleCode } from "@/lib/ads/google-oauth";
import { getDb } from "@/lib/db";
import { GOOGLE_STATE_COOKIE, GOOGLE_STATE_PATH, backToConnections, googleRedirectUri } from "@/lib/hub/google-login";
import { requireHub } from "@/lib/hub/session";
import { saveGoogleConnection } from "@/lib/hub/sources-repository";

/** Возврат из Google: проверяем state, меняем код на токен, сохраняем его зашифрованным. */
export async function GET(request: Request) {
  const who = await requireHub();
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const expected = jar.get(GOOGLE_STATE_COOKIE)?.value;
  jar.delete({ name: GOOGLE_STATE_COOKIE, path: GOOGLE_STATE_PATH });
  if (params.get("error")) return backToConnections("cancelled");
  if (!expected || params.get("state") !== expected || !expected.endsWith(`.${who.userId}`)) return backToConnections("state");
  const code = params.get("code");
  if (!code) return backToConnections("error");
  try {
    const host = (await headers()).get("host") ?? "";
    const { refreshToken, email, searchConsole } = await exchangeGoogleCode(process.env, code, googleRedirectUri(host));
    if (!searchConsole) return backToConnections("scope");
    await saveGoogleConnection(getDb(), who, refreshToken, email);
  } catch (e) {
    console.error("[hub-google]", (e as Error).message);
    return backToConnections("error");
  }
  return backToConnections("ok");
}
