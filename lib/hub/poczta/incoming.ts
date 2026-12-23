import { safeUrl } from "./html.ts";
import type { Person } from "./types.ts";

/** Разбор того, что присылает почта: чужой HTML в текст, адреса, темы. Чистые функции. */
const NAMED: Record<string, string> = {
  nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&", oacute: "ó", Oacute: "Ó", ndash: "–", mdash: "—", hellip: "…",
  bdquo: "„", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", laquo: "«", raquo: "»", bull: "•", middot: "·", copy: "©", reg: "®",
  trade: "™", euro: "€", zwnj: "", zwj: "", shy: "",
};
export const decodeEntities = (s: string) =>
  s.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z]{2,8}));/g, (all, dec?: string, hex?: string, name?: string) => {
    if (name) return NAMED[name] ?? all;
    const code = dec ? Number(dec) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
  });

/** Postgres не хранит нулевой байт в тексте. */
const printable = (s: string) => s.replace(/\u0000/g, "");

/** HTML чужого письма → читаемый текст. Сам HTML не храним и не показываем. */
export function mailToText(html: string, max = 200_000) {
  const text = html
    .slice(0, 2_000_000)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|head|title)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
    .replace(/\s+/g, " ")
    .replace(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a\s*>/gi, (_, a?: string, b?: string, inner = "") => {
      const label = decodeEntities(inner.replace(/<[^>]*>/g, "")).trim();
      const url = safeUrl(decodeEntities(a ?? b ?? ""));
      // Адрес дописываем, только если его не видно в самом тексте. Длинные ссылки рассылок пропускаем.
      const extra = url && /^https?:/i.test(url) && url.length <= 200 && label && !label.includes(url.replace(/^https?:\/\/(www\.)?|\/$/g, ""));
      return extra ? `${inner} (${url.replace(/&/g, "&amp;")})` : inner;
    })
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<br\b[^>]*>|<\/(div|li|tr|h[1-6]|blockquote|ul|ol|table)\s*>/gi, "\n")
    .replace(/<\/p\s*>|<hr\b[^>]*>/gi, "\n\n")
    .replace(/<\/t[dh]\s*>/gi, " ")
    .replace(/<\/?[a-zA-Z!][^>]*>/g, "");
  return printable(decodeEntities(text))
    .replace(/[\u200b\ufeff]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** «"Marta" &lt;marta@firma.pl&gt;,biuro@firma.pl» → адресаты. «Not Provided» и мусор отбрасываем. */
export function parseAddresses(raw: string): Person[] {
  const people: Person[] = [];
  const text = decodeEntities(raw);
  for (const m of text.matchAll(/(?:("[^"]*"|[^",;<>]*)\s*<\s*([^\s<>,;]+@[^\s<>,;]+)\s*>)|([^\s<>,;"]+@[^\s<>,;"]+)/g)) {
    const email = (m[2] ?? m[3]).toLowerCase();
    if (email.length <= 254 && !people.some((p) => p.email === email)) {
      people.push({ name: printable((m[1] ?? "").replace(/"/g, "").trim()).slice(0, 200), email });
    }
  }
  return people.slice(0, 50);
}

export const cleanLine = (s: string, max: number) => printable(decodeEntities(s)).replace(/\s+/g, " ").trim().slice(0, max);

const PREFIX = /^(?:(?:re|odp|fw|fwd|pd)\s*:\s*)+/i;
export const isReplySubject = (subject: string) => PREFIX.test(subject.trim());
export const baseSubject = (subject: string) => subject.trim().replace(PREFIX, "").toLowerCase();

/** Письма роботов идут в «Powiadomienia», а не в «Do odpowiedzi». */
export const isRobot = (email: string) =>
  /^(no-?reply|do-?not-?reply|nie-?odpowiadaj|notifications?|powiadomienia|mailer-daemon|postmaster|bounces?|newsletter)([+._-]|@)/i.test(email)
  || /[._+-](no-?reply|noreply)@/i.test(email);

const MIME: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  txt: "text/plain", csv: "text/csv", zip: "application/zip", ics: "text/calendar", mp4: "video/mp4",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const mimeOf = (name: string) => MIME[name.split(".").at(-1)?.toLowerCase() ?? ""] ?? "application/octet-stream";
export const fileName = (name: string) =>
  decodeEntities(name).replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim().slice(-200) || "plik";
