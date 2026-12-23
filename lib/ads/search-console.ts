import { createSign } from "node:crypto";

/**
 * Google Search Console (tylko odczyt): dzienne kliknięcia, wyświetlenia i średnia pozycja strony
 * oraz stan map witryny. Autoryzacja kontem usługi Google — klient dodaje jego e-mail jako
 * użytkownika (uprawnienia „Ograniczone”) w swojej usłudze Search Console.
 *
 * Zmienne: GOOGLE_SC_CLIENT_EMAIL, GOOGLE_SC_PRIVATE_KEY (PEM z pliku JSON klucza; „\n” mogą być zapisane jako tekst).
 * Dane SC mają 2–3 dni opóźnienia — synchronizacja co godzinę i tak bierze ostatnie 30 dni.
 */
type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export type SeoRow = { date: string; clicks: number; impressions: number; position: number | null };
export type SeoStatus = {
  sitemaps: number;
  errors: number;
  warnings: number;
  lastDownloaded: string | null;
  error?: string;
};

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

export function searchConsoleConfigured(env: Env) {
  return Boolean(env.GOOGLE_SC_CLIENT_EMAIL && env.GOOGLE_SC_PRIVATE_KEY);
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** Token dostępu konta usługi (JWT RS256 → OAuth). */
export async function serviceAccountToken(env: Env, fetchImpl: Fetch = fetch, now = Date.now()) {
  const iat = Math.floor(now / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: env.GOOGLE_SC_CLIENT_EMAIL,
      scope: SCOPE,
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp: iat + 3600,
    }),
  );
  const key = (env.GOOGLE_SC_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(key).toString("base64url");
  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${signature}`,
    }),
  });
  const json = (await res.json()) as { access_token?: string; error_description?: string; error?: string };
  if (!res.ok || !json.access_token)
    throw new Error(`Google OAuth: ${json.error_description ?? json.error ?? res.status}`);
  return json.access_token;
}

const siteBase = (site: string) =>
  `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}`;

async function scError(res: Response) {
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  const msg = body.error?.message ?? String(res.status);
  // Najczęstszy przypadek: konto usługi nie zostało dodane do usługi SC klienta.
  return new Error(
    res.status === 403
      ? "Search Console: brak dostępu do tej strony — połącz konto Google, które ma dostęp do niej w Search Console"
      : `Search Console: ${msg}`,
  );
}

/** Strony, do których konto Google ma dostęp (bez niezweryfikowanych: z nich danych nie ma). */
export async function fetchSites(token: string, fetchImpl: Fetch = fetch): Promise<string[]> {
  const res = await fetchImpl("https://www.googleapis.com/webmasters/v3/sites", { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw await scError(res);
  const json = (await res.json()) as { siteEntry?: { siteUrl: string; permissionLevel: string }[] };
  return (json.siteEntry ?? []).filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
}

/** Dzienne kliknięcia / wyświetlenia / pozycja za okres [from, to] (daty YYYY-MM-DD, włącznie). */
export async function fetchSeoDaily(
  site: string,
  from: string,
  to: string,
  token: string,
  fetchImpl: Fetch = fetch,
): Promise<SeoRow[]> {
  const res = await fetchImpl(`${siteBase(site)}/searchAnalytics/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ startDate: from, endDate: to, dimensions: ["date"], rowLimit: 500 }),
  });
  if (!res.ok) throw await scError(res);
  const json = (await res.json()) as {
    rows?: { keys: string[]; clicks: number; impressions: number; position: number }[];
  };
  return (json.rows ?? []).map((r) => ({
    date: r.keys[0],
    clicks: Math.round(r.clicks),
    impressions: Math.round(r.impressions),
    position: r.impressions > 0 ? Math.round(r.position * 100) / 100 : null,
  }));
}

/** Stan map witryny: ile zgłoszonych, błędy, ostrzeżenia, kiedy Google ostatnio pobrał. */
export async function fetchSeoStatus(site: string, token: string, fetchImpl: Fetch = fetch): Promise<SeoStatus> {
  const res = await fetchImpl(`${siteBase(site)}/sitemaps`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw await scError(res);
  const json = (await res.json()) as {
    sitemap?: { errors?: string; warnings?: string; lastDownloaded?: string }[];
  };
  const list = json.sitemap ?? [];
  const last = list
    .map((s) => s.lastDownloaded)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);
  return {
    sitemaps: list.length,
    errors: list.reduce((n, s) => n + Number(s.errors ?? 0), 0),
    warnings: list.reduce((n, s) => n + Number(s.warnings ?? 0), 0),
    lastDownloaded: last ?? null,
  };
}
