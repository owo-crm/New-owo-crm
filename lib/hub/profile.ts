import { z } from "zod";

/** Профиль партнёра в Hub (чистые функции: можно и в браузере, без базы). Из него собираются подпись письма, карточки и «кто что делает». */
export type HubProfile = {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  title: string;
  /** Нормализованный номер: «+48500100200» или пусто. */
  phone: string;
  /** Версия фото (секунды последней замены) или null: фото нет, показываем инициалы. */
  avatarVersion: number | null;
};

/** «500 100 200», «0048 500-100-200», «+48 (500) 100 200» → «+48500100200». Пусто остаётся пустым. */
export function normalizePhone(value: string) {
  let digits = value.replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = "+" + digits.slice(2);
  if (!digits.startsWith("+") && digits.length === 9) digits = "+48" + digits;
  if (!digits.startsWith("+")) digits = "+" + digits;
  return "+" + digits.slice(1).replace(/\+/g, "");
}

/** Для показа: польский номер группами «+48 500 100 200», остальные как есть. */
export function formatPhone(phone: string) {
  const m = /^\+48(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return m ? `+48 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, "required").max(60, "tooLong"),
  lastName: z.string().trim().max(80, "tooLong"),
  title: z.string().trim().max(80, "tooLong"),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((v) => v === "" || /^\+\d{8,15}$/.test(v), "phone"),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export function fullName(p: Pick<HubProfile, "firstName" | "lastName">) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

export function initials(p: Pick<HubProfile, "firstName" | "lastName" | "email">) {
  const letters = [p.firstName, p.lastName].filter(Boolean).map((w) => w[0]);
  return (letters.join("") || p.email[0] || "?").toUpperCase().slice(0, 2);
}

/** Адрес фото. С версией: после замены браузер не покажет старое из кэша. */
export function hubAvatarUrl(p: Pick<HubProfile, "userId" | "avatarVersion">) {
  return p.avatarVersion ? `/profil/awatar/${p.userId}?v=${p.avatarVersion}` : null;
}

/** Чего не хватает для подписи письма (имя есть всегда). */
export function missingFields(p: HubProfile): Array<"lastName" | "title" | "phone"> {
  return (["lastName", "title", "phone"] as const).filter((k) => !p[k]);
}
