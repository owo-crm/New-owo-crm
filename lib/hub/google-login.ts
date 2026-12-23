/** Общее для начала и конца входа Google в Hub. */
export const GOOGLE_STATE_COOKIE = "hub_g_state";
export const GOOGLE_STATE_PATH = "/polaczenia/google";

/** Этот же адрес должен быть записан в Google Cloud (Authorized redirect URIs). */
export function googleRedirectUri(host: string) {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${local ? "http" : "https"}://${host}${GOOGLE_STATE_PATH}/callback`;
}

export const backToConnections = (result: string) =>
  new Response(null, { status: 303, headers: { Location: `/polaczenia?google=${result}` } });
