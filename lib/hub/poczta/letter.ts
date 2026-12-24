import type { HubProfile } from "../profile.ts";
import { signatureHtml, type SignatureLabels } from "../signature.ts";
import { htmlToText, sanitizeHtml } from "./html.ts";

/**
 * Письмо целиком в стиле «papier» (sites/owoads/mail/szablon): логотип, текст, подпись из профиля.
 * Тот же HTML идёт в предпросмотр редактора и в отправку. Шапка и подпись не редактируются.
 */
const INK = "#07070A";
const TEXT = "#1C1C22";
const ACCENT = "#2B2BFF";
const P = `margin:0 0 22px;font-size:17px;line-height:29px;color:${TEXT}`;

export function letterBody(html: string) {
  // Пустые строки из редактора не нужны: отступы между абзацами задаёт шаблон.
  const clean = sanitizeHtml(html).replace(/<p>(\s|<br>)*<\/p>/g, "");
  let first = true;
  return clean
    .replace(/<p>([\s\S]*?)<\/p>/g, (_, inner: string) => {
      const plain = htmlToText(inner);
      // Первая короткая строка с запятой или «!» — приветствие, крупно, как в шаблоне.
      const greeting = first && plain.length <= 60 && /[,!]$/.test(plain) && !inner.includes("<img");
      first = false;
      if (greeting) {
        const accented = inner.replace(/<span data-field="\w+">/g, `<span style="color:${ACCENT}">`);
        return `<div style="margin:0 0 26px;font-size:40px;line-height:46px;letter-spacing:-.025em;color:${INK}">${accented}</div>`;
      }
      return `<p style="${P}">${inner}</p>`;
    })
    .replace(/<(ul|ol)>/g, `<$1 style="margin:0 0 22px;padding:0 0 0 22px;font-size:17px;line-height:29px;color:${TEXT}">`)
    .replace(/<li>/g, `<li style="margin:0 0 4px">`)
    .replace(/<a href=/g, `<a style="color:${INK};text-decoration:underline" href=`)
    .replace(/<img /g, `<img style="display:block;max-width:100%;height:auto;border:0;border-radius:6px" `)
    .replace(/<span data-field="\w+">/g, "<span>");
}

export function letterHtml(input: {
  bodyHtml: string;
  profile: Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">;
  labels: SignatureLabels;
  /** Готовый HTML между текстом и подписью (таблица рапорта). Не чистится: только из нашего кода. */
  after?: string;
  /** Корень картинок: «/hub» в предпросмотре, «https://owocrm.com/hub» в настоящем письме. */
  assets: string;
}) {
  const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  const gap = (h: number) => `<div style="height:${h}px;line-height:${h}px;font-size:0">&nbsp;</div>`;
  return `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head>
<body style="margin:0;background:#EDEDE8">
<table ${T} width="100%" bgcolor="#EDEDE8" style="width:100%;background-color:#EDEDE8;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif"><tr><td align="center">
<table ${T} width="600" style="width:100%;max-width:600px;text-align:left"><tr><td style="padding:36px 40px;overflow-wrap:anywhere">
<img src="${input.assets}/mail-logo.png" width="120" height="45" alt="OWO ADS" style="display:block;border:0;width:120px;height:45px;color:${INK};font-size:20px;font-weight:bold">
${gap(72)}
${letterBody(input.bodyHtml)}${input.after ?? ""}
${gap(42)}
${signatureHtml(input.profile, input.labels, `${input.assets}/sygnet.png`)}
</td></tr></table></td></tr></table>
</body></html>`;
}
