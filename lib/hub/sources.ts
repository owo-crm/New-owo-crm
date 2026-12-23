/** Рекламные аккаунты и сайты клиентов: типы и правила без базы (можно и в браузере). */

export const SOURCE_PLATFORMS = ["meta", "search_console"] as const;
export type SourcePlatform = (typeof SOURCE_PLATFORMS)[number];

/** Аккаунт или сайт, который видит вход агентства. */
export type AvailableSource = {
  platform: SourcePlatform;
  externalId: string;
  name: string;
  currency: string;
  /** Клиент, которому он уже назначен. */
  clientId: string | null;
  clientName: string | null;
};
/** Что отдала одна платформа: список или понятная причина, почему его нет. */
export type PlatformState = { configured: boolean; connected: boolean; error: string | null; items: AvailableSource[] };
export type Available = Record<SourcePlatform, PlatformState>;

export type ClientSource = {
  id: string;
  platform: SourcePlatform;
  externalId: string;
  name: string;
  currency: string;
  useHub: boolean;
  hubError: string | null;
  paused: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  /** Последние 30 дней. */
  clicks: number;
  impressions: number;
  spend: number;
  leads: number;
  position: number | null;
};
export type Crm = { id: string; name: string };
export type ClientSources = { crm: Crm | null; crms: Crm[]; sources: ClientSource[] };

/** Цифры Search Console двумя входами за одни и те же дни. */
export type Comparison = { from: string; to: string; hub: SeoSum; crm: SeoSum };
export type SeoSum = { clicks: number; impressions: number };

/** «act_12-34» → «1234»: один аккаунт Meta в CRM мог быть записан по-разному. */
export const metaId = (value: string) => value.replace(/\D/g, "");

/** Домен ресурса Search Console: у «sc-domain:x.pl» и «https://www.x.pl/» он общий. */
export function siteHost(site: string) {
  const host = site.startsWith("sc-domain:") ? site.slice(10) : URL.canParse(site) ? new URL(site).hostname : site;
  return host.toLowerCase().replace(/^www\./, "");
}

/** Как показать адрес ресурса человеку. */
export const siteLabel = (site: string) => site.replace(/^sc-domain:/, "").replace(/^https?:\/\//, "").replace(/\/$/, "");
