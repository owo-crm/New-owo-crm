import { formatPhone, fullName, type HubProfile } from "./profile.ts";

/**
 * Подпись письма из профиля, в стиле шаблона «papier» (sites/owoads/mail/szablon).
 * Один и тот же HTML идёт в предпросмотр профиля и в письма из Hub: что видишь, то и уйдёт.
 * Пустые поля просто не выводятся.
 */
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type SignatureLabels = { phone: string; title: string; cities: string };

export function signatureHtml(
  profile: Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">,
  labels: SignatureLabels,
  sygnetUrl: string,
) {
  const label = (text: string) =>
    `<div style="font-size:11px;line-height:16px;letter-spacing:.1em;color:#4A4A55">${esc(text.toUpperCase())}</div>`;
  const cell = (inner: string) =>
    `<td valign="top" width="50%" style="width:50%;padding-right:12px">${inner}</td>`;
  const cells = [
    profile.phone &&
      cell(
        label(labels.phone) +
          `<div style="padding-top:4px;font-size:15px;line-height:22px;color:#07070A"><a href="tel:${esc(profile.phone)}" style="color:#07070A;text-decoration:none">${esc(formatPhone(profile.phone))}</a></div>`,
      ),
    profile.title &&
      cell(
        label(labels.title) +
          `<div style="padding-top:4px;font-size:15px;line-height:22px;color:#07070A">${esc(profile.title)}</div>`,
      ),
  ].filter(Boolean);
  const name = fullName(profile) || profile.email;
  return [
    `<div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#07070A">`,
    `<div style="border-top:1px solid #C4C4CC;font-size:0;line-height:0">&nbsp;</div>`,
    `<div style="height:34px;line-height:34px;font-size:0">&nbsp;</div>`,
    `<div style="font-size:28px;line-height:34px;letter-spacing:-.02em;color:#07070A">${esc(name)}</div>`,
    `<div style="padding-top:10px;font-size:17px;line-height:24px"><a href="mailto:${esc(profile.email)}" style="color:#07070A;text-decoration:underline">${esc(profile.email)}</a></div>`,
    cells.length
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin-top:26px"><tr>${cells.join("")}</tr></table>`
      : "",
    `<div style="height:48px;line-height:48px;font-size:0">&nbsp;</div>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%"><tr>`,
    `<td valign="middle" style="font-size:11px;line-height:16px;letter-spacing:.1em;color:#07070A">${esc(labels.cities.toUpperCase())}</td>`,
    `<td valign="middle" align="right" width="14" style="width:14px;font-size:0;line-height:0"><img src="${esc(sygnetUrl)}" width="14" height="20" alt="" style="display:block;border:0"></td>`,
    `</tr></table></div>`,
  ].join("");
}
