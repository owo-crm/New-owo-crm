import { t } from "../../i18n.ts";
import { formatPhone, fullName, type HubProfile } from "../profile.ts";
import { escapeHtml as esc } from "./html.ts";

/**
 * Общий шаблон автоматических писем (рапорт, rozliczenie): тёмная шапка, карточка с приветствием, блоки, тёмный низ.
 * Композиция из docs/brand/mail-d.html, цвета и формы из книги марки V8. Письма, которые пишет человек, живут в letter.ts.
 * Только таблицы и стили в тегах: Gmail и Outlook выбрасывают остальное. Шапки рисует scripts/hub-mail-images.mjs.
 */
export const VOID = "#07070A";
const BONE = "#EDEDE8";
const ELECTRIC = "#2B2BFF";
const SOFT = "#5C5C68";
const LINE = "#E2E2E0";
const BAND = "#F5F5F2";
const GOOD = "#0B7A4B";
const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"';
const PAD = 28;

export type AutomaticHeader = "raport-tydzien" | "raport-miesiac" | "rozliczenie";
/** good: изменение в лучшую сторону (зелёное). Остальные изменения спокойного цвета, но видны. */
export type Change = { up: boolean; text: string; good: boolean };
/** value null = данных нет: так и пишем, ноль не ставим. */
export type Figure = { label: string; value: string | null; change?: Change | null; note?: string };

const none = () => `<span style="color:${SOFT};font-weight:400">${esc(t("hub.report.noData"))}</span>`;
const change = (c: Change | null | undefined) => (c ? `<span style="font-weight:700;white-space:nowrap;color:${c.good ? GOOD : SOFT}">${c.up ? "▲" : "▼"}&nbsp;${esc(c.text)}</span>` : "");
const label = (text: string) => `<div style="font-size:12px;line-height:18px;font-weight:700;letter-spacing:.12em;color:${SOFT}">${esc(text.toUpperCase())}</div>`;
const small = (text: string) => `<div style="font-size:13px;line-height:19px;color:${SOFT}">${esc(text)}</div>`;

export const notes = (list: string[]) => (list.length ? `<div style="padding-top:18px">${list.map(small).join("")}</div>` : "");

export function section(title: string, body: string, options: { band?: boolean; cut?: boolean } = {}) {
  const color = options.band ? BAND : "#FFFFFF";
  return `<tr><td bgcolor="${color}" style="background-color:${color};padding:30px ${PAD}px;${options.cut ? "border-top:2px dashed #D6D6D2" : ""}">${label(title)}${body}</td></tr>`;
}

export const hero = (f: Figure) =>
  f.value === null
    ? `<div style="padding-top:10px;font-size:28px;line-height:36px">${none()}</div>${f.note ? small(f.note) : ""}`
    : `<div style="padding-top:8px"><span style="font-size:72px;line-height:76px;font-weight:800;letter-spacing:-.04em;color:${VOID}">${esc(f.value)}</span>${
        f.change ? `<span style="font-size:15px;line-height:22px;padding-left:14px">${change(f.change)}</span>` : ""
      }</div>${f.note ? small(f.note) : ""}`;

/** Три цифры в ряд, под каждой изменение. */
export const trio = (list: Figure[], line = true) =>
  `<table ${T} style="width:100%;margin-top:18px;${line ? `border-top:1px solid ${LINE}` : ""}"><tr>${list
    .map(
      (f, i) =>
        `<td valign="top" width="${Math.floor(100 / list.length)}%" style="padding:18px 4px 0 ${i ? 14 : 0}px;${i ? `border-left:1px solid ${LINE}` : ""}"><div style="font-size:13px;line-height:18px;color:${SOFT}">${esc(f.label)}</div><div style="padding-top:4px;line-height:26px;color:${VOID};${
          f.value === null ? `font-size:14px">${none()}` : `font-size:20px;font-weight:700;letter-spacing:-.01em">${esc(f.value)}`
        }</div>${f.change ? `<div style="padding-top:2px;font-size:13px;line-height:18px">${change(f.change)}</div>` : ""}</td>`,
    )
    .join("")}</tr></table>`;

/** Столбики из ячеек таблицы: картинок с цифрами клиента на сервере не храним. */
export function bars(list: { label: string; /** null: за этот день данных нет, столбика тоже нет. */ value: number | null }[]) {
  const max = Math.max(...list.map((b) => b.value ?? 0));
  // Синим только один лучший день. Когда таких несколько, выделять нечего.
  const best = max > 0 && list.filter((b) => b.value === max).length === 1;
  const gap = list.length > 14 ? 2 : 8;
  const side = `padding:0 ${gap / 2}px`;
  return `<table ${T} style="width:100%;table-layout:fixed;margin-top:20px"><tr>${list
    .map((b) => {
      if (b.value === null) return `<td height="110" style="height:110px;${side}">&nbsp;</td>`;
      const h = max ? Math.max(3, Math.round((b.value / max) * 110)) : 3;
      const color = best && b.value === max ? ELECTRIC : "#CFCFDC";
      return `<td valign="bottom" height="110" style="height:110px;${side}"><div style="height:${h}px;line-height:${h}px;font-size:0;background-color:${color};border-radius:${gap === 2 ? 2 : 5}px">&nbsp;</div></td>`;
    })
    .join("")}</tr><tr>${list
    .map((b) => `<td align="center" style="padding-top:8px;font-size:12px;line-height:16px;color:${SOFT};white-space:nowrap">${esc(b.label) || "&nbsp;"}</td>`)
    .join("")}</tr></table>`;
}

export const rows = (list: Figure[]) =>
  `<table ${T} style="width:100%;margin-top:10px">${list
    .map(
      (f) =>
        `<tr><td valign="top" style="padding:9px 12px 9px 0;font-size:15px;line-height:22px;font-weight:700;color:${VOID}">${esc(f.label)}</td><td valign="top" align="right" style="padding:9px 0;font-size:15px;line-height:22px;color:${VOID}">${
          f.value === null ? none() : esc(f.value)
        }${f.change ? `&nbsp; ${change(f.change)}` : ""}</td></tr>`,
    )
    .join("")}</table>`;

export const button = (text: string, href: string) =>
  `<tr><td align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:6px ${PAD}px 38px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${ELECTRIC}" style="background-color:${ELECTRIC};border-radius:10px"><a href="${esc(href)}" style="display:inline-block;padding:15px 32px;font-size:16px;line-height:22px;font-weight:700;color:#FFFFFF;text-decoration:none">${esc(text)}</a></td></tr></table></td></tr>`;

/** Список услуг с суммами и чёрная плашка итога. */
export const bill = (items: { title: string; detail: string; amount: string }[], total: { label: string; amount: string }) =>
  `<table ${T} style="width:100%;margin-top:12px">${items
    .map(
      (x) =>
        `<tr><td valign="top" style="border-top:1px solid ${LINE};padding:16px 16px 16px 0;font-size:15px;line-height:22px;color:${VOID}"><b>${esc(x.title)}</b>${x.detail ? small(x.detail) : ""}</td><td valign="top" align="right" style="border-top:1px solid ${LINE};padding:16px 0;font-size:15px;line-height:22px;white-space:nowrap;color:${VOID}">${esc(x.amount)}</td></tr>`,
    )
    .join("")}</table><table ${T} bgcolor="${VOID}" style="width:100%;margin-top:8px;background-color:${VOID};border-radius:12px"><tr><td style="padding:20px 0 20px 22px;font-size:12px;line-height:18px;font-weight:700;letter-spacing:.12em;color:#B9B9C4">${esc(total.label.toUpperCase())}</td><td align="right" style="padding:18px 22px 18px 12px;font-size:28px;line-height:34px;font-weight:800;letter-spacing:-.02em;white-space:nowrap;color:${BONE}">${esc(total.amount)}</td></tr></table>`;

export function automaticLetter(input: {
  header: AutomaticHeader; /** Одна строка под заголовком. */ subtitle: string; greeting: string; /** Имя внутри приветствия, выделяется цветом. */ name: string;
  facts: { label: string; value: string }[]; /** Готовые блоки section() и button(). */ body: string;
  profile: Pick<HubProfile, "email" | "firstName" | "lastName" | "phone">; /** «/hub» в предпросмотре, «https://owocrm.com/hub» в письме. */ assets: string;
}) {
  const { header, profile } = input;
  const at = input.name ? input.greeting.lastIndexOf(input.name) : -1;
  const hello = at < 0 ? esc(input.greeting) : `${esc(input.greeting.slice(0, at))}<span style="color:${ELECTRIC}">${esc(input.name)}</span>${esc(input.greeting.slice(at + input.name.length))}`;
  const facts = input.facts
    .map((f, i) => `<tr><td valign="top" style="padding:12px 0 12px 16px;font-size:14px;line-height:20px;font-weight:700;color:${VOID};${i ? `border-top:1px solid ${LINE}` : ""}">${esc(f.label)}</td><td valign="top" align="right" style="padding:12px 16px 12px 10px;font-size:14px;line-height:20px;color:${VOID};${i ? `border-top:1px solid ${LINE}` : ""}">${esc(f.value)}</td></tr>`)
    .join("");
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:${BONE};text-decoration:underline;white-space:nowrap">${esc(text)}</a>`;
  const contact = [profile.phone && link(`tel:${profile.phone}`, formatPhone(profile.phone)), link(`mailto:${profile.email}`, profile.email)].filter(Boolean).join(" &nbsp; ");
  // Карточка лежит наполовину на тёмном, наполовину на белом. Отрицательных отступов в почте нет, поэтому она из двух половин.
  return `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head>
<body style="margin:0;background:${BONE}">
<table ${T} bgcolor="${BONE}" style="width:100%;background-color:${BONE};font-family:'Helvetica Neue',Helvetica,Arial,sans-serif"><tr><td align="center" style="padding:20px 10px">
<table ${T} bgcolor="#FFFFFF" style="width:100%;max-width:600px;text-align:left;background-color:#FFFFFF;border-radius:22px;overflow:hidden;overflow-wrap:anywhere">
<tr><td bgcolor="${VOID}" style="background-color:${VOID};border-radius:22px 22px 0 0;font-size:0;line-height:0"><img src="${input.assets}/mail/${header}.png" width="600" alt="OWO ADS: ${esc(t(`hub.automatic.headers.${header}`))}" style="display:block;width:100%;height:auto;border:0;border-radius:22px 22px 0 0;color:${BONE};font-size:24px;line-height:32px;font-weight:bold;text-align:center"></td></tr>
<tr><td bgcolor="${VOID}" align="center" style="background-color:${VOID};padding:0 20px"><div style="padding:2px 8px 30px;font-size:15px;line-height:22px;color:#B9B9C4">${esc(input.subtitle)}</div>
<table ${T} bgcolor="#FFFFFF" style="width:100%;background-color:#FFFFFF;border-radius:18px 18px 0 0"><tr><td align="center" style="padding:26px 20px 18px;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.02em;color:${VOID}">${hello}</td></tr></table></td></tr>
<tr><td style="padding:0 20px"><table ${T} style="width:100%;border-collapse:separate;border:1px solid ${LINE};border-top:0;border-radius:0 0 18px 18px"><tr><td style="padding:0 19px 20px"><table ${T} bgcolor="${BAND}" style="width:100%;background-color:${BAND};border-radius:10px">${facts}</table></td></tr></table></td></tr>
${input.body}
<tr><td bgcolor="${VOID}" align="center" style="background-color:${VOID};border-radius:0 0 22px 22px;padding:34px 24px"><img src="${input.assets}/mail/logo.png" width="120" height="45" alt="OWO ADS" style="display:block;margin:0 auto;border:0;width:120px;height:45px;color:${BONE}">
<div style="padding-top:20px;font-size:14px;line-height:22px;color:#B9B9C4">${esc(t("hub.automatic.questions", { name: fullName(profile) || profile.email }))}<br>${contact}</div>
<div style="padding-top:16px;font-size:12px;line-height:18px;color:#8C8C96">OWO Ads, ${esc(t("hub.signature.cities"))}</div></td></tr>
</table></td></tr></table>
</body></html>`;
}
