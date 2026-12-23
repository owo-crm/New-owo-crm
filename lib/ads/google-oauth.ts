/**
 * Logowanie Google (OAuth) dla Search Console — tylko odczyt. Klient klika „Połącz z Google”,
 * loguje się kontem z dostępem do SC, a my trzymamy zaszyfrowany refresh token.
 * Zmienne: GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET.
 * Adres powrotu (Authorized redirect URI): https://<domena CRM>/crm/google/callback
 */
type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export const GOOGLE_SCOPES = "openid email https://www.googleapis.com/auth/webmasters.readonly";

export function googleOAuthConfigured(env: Env) {
  return Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET);
}

export function googleAuthUrl(env: Env, redirectUri: string, state: string) {
  const q = new URLSearchParams({
    client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function tokenRequest(body: Record<string, string>, fetchImpl: Fetch) {
  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    id_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    const err = new Error(`Google: ${json.error_description ?? json.error ?? res.status}`);
    (err as Error & { code?: string }).code = json.error;
    throw err;
  }
  return json;
}

/** Wymiana kodu z logowania na tokeny + e-mail konta (z id_token). */
export async function exchangeGoogleCode(env: Env, code: string, redirectUri: string, fetchImpl: Fetch = fetch) {
  const json = await tokenRequest(
    {
      code,
      client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "",
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    },
    fetchImpl,
  );
  if (!json.refresh_token) throw new Error("Google nie zwrócił tokenu odświeżania — spróbuj połączyć ponownie");
  let email: string | null = null;
  try {
    const payload = JSON.parse(Buffer.from((json.id_token ?? "").split(".")[1] ?? "", "base64url").toString("utf8"));
    email = typeof payload.email === "string" ? payload.email : null;
  } catch {}
  // Na ekranie Google można odznaczyć dostęp do Search Console — wtedy logowanie się uda, ale danych nie będzie.
  const searchConsole = (json.scope ?? "").includes("webmasters");
  return { refreshToken: json.refresh_token, email, searchConsole };
}

/** Świeży token dostępu z zapisanego refresh tokenu. */
export async function googleAccessToken(env: Env, refreshToken: string, fetchImpl: Fetch = fetch) {
  try {
    const json = await tokenRequest(
      {
        refresh_token: refreshToken,
        client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "",
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
        grant_type: "refresh_token",
      },
      fetchImpl,
    );
    return json.access_token!;
  } catch (e) {
    if ((e as Error & { code?: string }).code === "invalid_grant")
      throw new Error("Google: połączenie wygasło — połącz konto Google ponownie");
    throw e;
  }
}
