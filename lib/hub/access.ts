/**
 * Кто может войти в OWO Hub. Hub только для партнёров OWO Ads (решение 071):
 * список адресов в HUB_EMAILS (через запятую), по умолчанию три ящика @owoads.com.
 */
export const HUB_SLUG = "owo-hub";
export const HUB_COOKIE = "hub_session";
export const DEFAULT_HUB_EMAILS = ["nikon@owoads.com", "ivan@owoads.com", "artem@owoads.com"];

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function hubEmails(raw: string | undefined): string[] {
  const list = (raw ?? "")
    .split(/[,;\s]+/)
    .map(normalizeEmail)
    .filter((e) => e.includes("@"));
  return list.length ? list : DEFAULT_HUB_EMAILS;
}

export function canSignIn(email: string, allowed: string[]) {
  return allowed.includes(normalizeEmail(email));
}

/** Имя по умолчанию из адреса: ivan.tarasiuk@… → «Ivan». В профиле его можно поменять. */
export function firstNameFromEmail(email: string) {
  const word = normalizeEmail(email).split("@")[0].split(/[._+-]/)[0].replace(/[^\p{L}]/gu, "");
  return word ? word[0].toUpperCase() + word.slice(1) : "";
}
