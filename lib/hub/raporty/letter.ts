import { t } from "../../i18n.ts";
import type { HubProfile } from "../profile.ts";
import { vocative } from "../poczta/fields.ts";
import { escapeHtml, htmlToText, textToHtml } from "../poczta/html.ts";
import { letterHtml } from "../poczta/letter.ts";
import { kindOf, monthLabel, periodLabel, type Period } from "../poczta/reports.ts";
import { count, decimal, money, monies, PDF_NAMES, pdfSources, totals, type AdsSource, type ReportData } from "./report.ts";

/** Письмо с рапортом: пять общих цифр в стиле «papier», источники отдельными PDF. Где данных нет, так и написано. */
export type ReportRow = { key: "spend" | "leadPrice" | "newClients" | "organic" | "search"; label: string; value: string; missing: boolean; notes: string[] };
type Sender = Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">;

export const reportKind = (p: Period) => (kindOf(p) === "month" ? "month" : "week");
/** «14–20 grudnia» или «listopad 2026»: этот же вид читает таймлайн «Raporty». */
export const reportPeriod = (p: Period) => (reportKind(p) === "month" ? monthLabel(p.from.slice(0, 7)) : periodLabel(p));
export const reportSubject = (p: Period) => t(`hub.report.subject.${reportKind(p)}`, { period: reportPeriod(p) });
export const dayText = (day: string) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${day}T00:00:00Z`));

export function reportRows(data: ReportData): ReportRow[] {
  const sum = totals(data);
  const none = t("hub.report.noData");
  const before = (value: string | null | undefined) => (value ? [t(`hub.report.before.${reportKind(data.period)}`, { value })] : []);
  const row = (key: ReportRow["key"], value: string | null, notes: string[]): ReportRow => ({ key, label: t(`hub.report.rows.${key}`), value: value ?? none, missing: value === null, notes });
  const name = (a: AdsSource) => t(`hub.report.platforms.${a.key}`);

  const spendNotes = sum.spend
    ? [
        ...before(monies(sum.spend.prev)),
        ...data.ads.filter((a) => a.coverage === "none").map((a) => t("hub.report.notes.without", { platform: name(a) })),
        ...data.ads.filter((a) => a.coverage === "partial" && a.until).map((a) => t("hub.report.notes.until", { platform: name(a), day: dayText(a.until!) })),
      ]
    : [data.ads.length ? t("hub.report.notes.failed") : t("hub.report.notes.adsNotConnected")];

  const n = data.leads.cur;
  const leadNote = n ? [t(data.leads.basis === "crm" ? "hub.report.notes.crmLeads" : "hub.report.notes.platformLeads", { n: count(n) })] : [];
  const price =
    sum.leadPrice ? row("leadPrice", money(sum.leadPrice.cur), [...before(sum.leadPrice.prev && money(sum.leadPrice.prev)), ...leadNote])
    : sum.leadPriceProblem === "noLeads" ? { ...row("leadPrice", null, [t("hub.report.notes.noLeads")]), value: t("hub.report.noLeads") }
    : row("leadPrice", null, sum.leadPriceProblem === "currencies" || sum.leadPriceProblem === "partial" ? [t(`hub.report.notes.${sum.leadPriceProblem}`), ...leadNote] : []);

  const { newClients, organic, seo } = data;
  const number = (v: number | null) => (v === null ? null : count(v));
  const seoNotes = seo.cur
    ? [
        ...before(seo.prev && count(seo.prev.clicks)),
        t(seo.cur.position === null ? "hub.report.notes.searchShort" : "hub.report.notes.search", {
          impressions: count(seo.cur.impressions), position: seo.cur.position === null ? "" : decimal(seo.cur.position),
        }),
        ...(seo.until ? [seo.problem === "delay" ? t("hub.report.notes.delay", { day: dayText(seo.until) }) : t("hub.report.notes.until", { platform: t("hub.report.platforms.search_console"), day: dayText(seo.until) })] : []),
      ]
    : [t(seo.problem === "notConnected" ? "hub.report.notes.siteNotConnected" : seo.problem === "delay" ? "hub.report.notes.delayAll" : "hub.report.notes.failed")];

  return [
    row("spend", sum.spend && monies(sum.spend.cur), spendNotes),
    price,
    row("newClients", number(newClients.cur), newClients.cur === null ? [t("hub.report.notes.newClients")] : before(number(newClients.prev))),
    row("organic", number(organic.cur), organic.cur === null ? [t("hub.report.notes.organic")] : [...before(number(organic.prev)), t("hub.report.notes.organicUnit")]),
    row("search", seo.cur && count(seo.cur.clicks), seoNotes),
  ];
}

const INK = "#07070A";
const SOFT = "#4A4A55";
const RULE = "border-top:1px solid #C4C4CC";

function table(rows: ReportRow[]) {
  const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"';
  return `<table ${T} style="width:100%;margin:14px 0 26px">${rows
    .map(
      (r) =>
        `<tr><td valign="top" style="${RULE};padding:18px 16px 18px 0;font-size:17px;line-height:24px;color:${INK}">${escapeHtml(r.label)}${r.notes
          .map((n) => `<div style="padding-top:3px;font-size:14px;line-height:20px;color:${SOFT}">${escapeHtml(n)}</div>`)
          .join("")}</td><td valign="top" align="right" style="${RULE};padding:16px 0 18px;white-space:nowrap;${
          r.missing ? `font-size:17px;line-height:28px;color:${SOFT}` : `font-size:28px;line-height:30px;letter-spacing:-.02em;color:${INK}`
        }">${escapeHtml(r.value)}</td></tr>`,
    )
    .join("")}</table>`;
}

export function reportLetter(input: {
  data: ReportData; clientName: string; note: string; recipients: { name: string }[]; profile: Sender; assets: string;
}) {
  const { data } = input;
  const kind = reportKind(data.period);
  const first = input.recipients.length === 1 ? input.recipients[0].name.trim().split(/\s+/)[0] : "";
  const greeting = first ? t("hub.report.hello", { name: vocative(first) }) : t("hub.report.greeting");
  const intro = t(`hub.report.intro.${kind}`, { client: input.clientName, period: reportPeriod(data.period) });
  const rows = reportRows(data);
  const files = pdfSources(data).map((s) => PDF_NAMES[s]);
  const attached = files.length ? t(files.length > 1 ? "hub.report.attached" : "hub.report.attachedOne", { files: files.join(", ") }) : "";
  const html = letterHtml({
    bodyHtml: textToHtml([greeting, intro, input.note].filter(Boolean).join("\n\n")),
    after: table(rows) + (attached && `<p style="margin:0;font-size:17px;line-height:29px;color:#1C1C22">${escapeHtml(attached)}</p>`),
    profile: input.profile, assets: input.assets,
    labels: { phone: t("hub.signature.phone"), title: t("hub.signature.title"), cities: t("hub.signature.cities") },
  });
  const bodyHtml = textToHtml(
    [greeting, intro, input.note, rows.map((r) => `${r.label}: ${r.value}`).join("\n"), attached].filter(Boolean).join("\n\n"),
  );
  return { subject: reportSubject(data.period), html, bodyHtml, text: htmlToText(bodyHtml), rows };
}
