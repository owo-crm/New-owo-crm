import "server-only";
import { headers } from "next/headers";

/** Вход в Zoho: cookie живёт десять минут и привязана к ящику, который подключают. */
export const STATE_COOKIE = "hub_zoho_state";
export const STATE_PATH = "/poczta/zoho";

export const back = (result: string) =>
  new Response(null, { status: 303, headers: { Location: `/poczta/skrzynki?zoho=${result}`, "Cache-Control": "no-store" } });

/** Должен буква в букву совпадать с Authorized Redirect URI в консоли Zoho. */
export async function redirectUri() {
  const host = (await headers()).get("host") ?? "";
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}/poczta/zoho/callback`;
}
