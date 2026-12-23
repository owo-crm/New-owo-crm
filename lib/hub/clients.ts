import { z } from "zod";
import { normalizePhone } from "./profile.ts";

/** Клиенты Hub: типы и правила без базы (можно и в браузере). */

/** Шаги до запуска рекламы по порядку. clients.stage = сколько из них закрыто. */
export const STEPS = ["meeting", "offer", "approval", "access", "materials", "campaign", "launch"] as const;
export type Step = (typeof STEPS)[number];
export const LIVE = STEPS.length;

export const LINK_KINDS = [
  "site", "crm", "meta_ads", "google_ads", "analytics", "search_console", "drive", "figma", "hosting", "other",
] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export type ClientLink = { kind: LinkKind; url: string; label: string };
export type ClientContact = { id: string; name: string; role: string; email: string; phone: string };
export type HubClient = {
  id: string;
  name: string;
  about: string;
  ownerId: string | null;
  stage: number;
  stageSince: string;
  archived: boolean;
  links: ClientLink[];
};
export type HubClientDetail = HubClient & { contacts: ClientContact[] };

/** 0–100 %, без дробей: 5 шагов из 7 → 71. */
export const percent = (stage: number) => Math.round((stage / LIVE) * 100);

/**
 * Куда перейдёт клиент, если нажать на шаг: незакрытый шаг закрывается вместе с предыдущими,
 * закрытый открывается заново.
 */
export const stageAfterClick = (stage: number, step: number) => (step < stage ? step : step + 1);

const warsawDay = (d: Date) => Date.parse(d.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }));
/** Сколько календарных дней прошло (по Варшаве): вчера вечером → сегодня утром = 1. */
export const daysSince = (iso: string, now: Date) =>
  Math.max(0, Math.round((warsawDay(now) - warsawDay(new Date(iso))) / 86_400_000));

/** «barowo.pl» → «https://barowo.pl». Пусто остаётся пустым, не ссылка → null. */
export function normalizeUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw) return "";
  const full = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(full);
    const web = url.protocol === "https:" || url.protocol === "http:";
    return web && url.hostname.includes(".") && !url.username ? url.href : null;
  } catch {
    return null;
  }
}

/** Короткий адрес для подписи: «https://www.barowo.pl/x» → «barowo.pl». */
export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export const clientSchema = z.object({
  name: z.string().trim().min(1, "required").max(120, "tooLong"),
  about: z.string().trim().max(160, "tooLong"),
  ownerId: z.uuid().nullable(),
});
export type ClientInput = z.infer<typeof clientSchema>;

export const stageSchema = z.number().int().min(0).max(LIVE);

export const contactSchema = z.object({
  name: z.string().trim().min(1, "required").max(120, "tooLong"),
  role: z.string().trim().max(80, "tooLong"),
  email: z.union([z.literal(""), z.email("email").max(254, "tooLong")], "email"),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => v === "" || /^\+\d{8,15}$/.test(v), "phone"),
});
export type ContactInput = z.infer<typeof contactSchema>;

export const linksSchema = z
  .array(z.object({ kind: z.enum(LINK_KINDS), url: z.string().max(2000), label: z.string().trim().max(60) }))
  .max(LINK_KINDS.length);
