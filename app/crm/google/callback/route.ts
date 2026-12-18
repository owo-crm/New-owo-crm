import { cookies, headers } from "next/headers";
import { requireOrganization } from "@/lib/auth/session";
import { asService, getDb } from "@/lib/db";
import { exchangeGoogleCode } from "@/lib/ads/google-oauth";
import { encryptSecret } from "@/lib/mail/secret";

// Powrót z logowania Google: sprawdzamy state, wymieniamy kod, zapisujemy zaszyfrowany token firmy.
export async function GET(request: Request) {
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/crm/ustawienia?google=${q}` } });
  const { user, organization } = await requireOrganization();
  const url = new URL(request.url);
  const jar = await cookies();
  const expected = jar.get("owo_g_state")?.value;
  jar.delete({ name: "owo_g_state", path: "/crm/google" });
  const state = url.searchParams.get("state");
  if (url.searchParams.get("error")) return back("cancelled");
  if (!expected || state !== expected || !expected.endsWith(`.${organization.id}`)) return back("state");
  if (!["owner", "admin"].includes(organization.role)) return back("forbidden");
  const code = url.searchParams.get("code");
  if (!code) return back("error");
  const host = (await headers()).get("host") ?? "";
  try {
    const { refreshToken, email } = await exchangeGoogleCode(process.env, code, `https://${host}/crm/google/callback`);
    await asService(getDb(), (tx) =>
      tx.query(
        `insert into public.google_connections (organization_id, refresh_token_enc, email, connected_by, connected_at)
         values ($1,$2,$3,$4, now())
         on conflict (organization_id) do update set refresh_token_enc = excluded.refresh_token_enc,
           email = excluded.email, connected_by = excluded.connected_by, connected_at = now()`,
        [organization.id, encryptSecret(refreshToken), email, user.id],
      ),
    );
    // Od razu pobierz dane przy następnej synchronizacji.
    await asService(getDb(), (tx) =>
      tx.query(
        "update public.ad_accounts set last_synced_at = null, last_error = null where organization_id = $1 and platform = 'search_console'",
        [organization.id],
      ),
    );
  } catch (e) {
    console.error("google oauth callback", (e as Error).message);
    return back("error");
  }
  return back("ok");
}
