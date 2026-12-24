import { t } from "../../i18n.ts";
import type { HubProfile } from "../profile.ts";
import { vocative } from "../poczta/fields.ts";
import { escapeHtml, htmlToText, textToHtml } from "../poczta/html.ts";
import { automaticLetter, bars, button, hero, notes, rows, section, trio, VOID, type Change, type Figure } from "../poczta/automatic.ts";
import { kindOf, monthLabel, periodLabel, type Period } from "../poczta/reports.ts";
import { count, decimal, money, monies, PDF_NAMES, pdfSources, periodDays, totals, type AdsSource, type Money, type ReportData } from "./report.ts";

/** Письмо с рапортом на общем шаблоне автоматических писем. Источники отдельными PDF. Где данных нет, так и написано. */
type Sender = Pick<HubProfile, "email" | "firstName" | "lastName" | "phone">;

export const reportKind = (p: Period) => (kindOf(p) === "month" ? "month" : "week");
/** «14–20 grudnia» или «listopad 2026»: этот же вид читает таймлайн «Raporty». */
export const reportPeriod = (p: Period) => (reportKind(p) === "month" ? monthLabel(p.from.slice(0, 7)) : periodLabel(p));
export const reportSubject = (p: Period) => t(`hub.report.subject.${reportKind(p)}`, { period: reportPeriod(p) });
export const dayText = (day: string) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${day}T00:00:00Z`));

/** Разница с прошлым периодом. Без изменений и без сравнения ничего не показываем. better: куда лучше, null = ни туда, ни сюда. */
function delta(cur: number, prev: number | null | undefined, show: (n: number) => string, better: "up" | "down" | null): Change | null {
  if (prev === null || prev === undefined || cur === prev) return null;
  const up = cur > prev;
  return { up, text: show(Math.abs(cur - prev)), good: better === (up ? "up" : "down") };
}
const single = (list: Money[] | undefined) => (list?.length === 1 ? list[0] : null);

/** Заявки, их цена, расход и новые клиенты: общие для рапорта и rozliczenia. notes: чего не хватает и почему. */
export function leadFigures(data: ReportData) {
  const sum = totals(data);
  const { leads, newClients } = data;
  const cash = (m: Money, p: Money | null, better: "down" | null) => (p?.currency === m.currency ? delta(m.grosze, p.grosze, (n) => money({ grosze: n, currency: m.currency }), better) : null);
  const spend = single(sum.spend?.cur);
  const name = (a: AdsSource) => t(`hub.report.platforms.${a.key}`);
  const notes = [
    ...(!data.ads.length ? [t("hub.report.notes.adsNotConnected")] : !sum.spend ? [t("hub.report.notes.failed")] : []),
    ...(sum.spend ? data.ads.filter((a) => a.coverage === "none").map((a) => t("hub.report.notes.without", { platform: name(a) })) : []),
    ...data.ads.filter((a) => a.coverage === "partial" && a.until).map((a) => t("hub.report.notes.until", { platform: name(a), day: dayText(a.until!) })),
    ...(sum.leadPriceProblem === "partial" || sum.leadPriceProblem === "currencies" ? [t(`hub.report.notes.${sum.leadPriceProblem}`)] : []),
  ];
  const figure = (key: "leads" | "leadPrice" | "spend" | "newClients", value: string | null, change: Change | null = null): Figure => ({ label: t(`hub.report.rows.${key}`), value, change });
  return {
    notes,
    leads: figure("leads", leads.cur === null ? null : count(leads.cur), leads.cur === null ? null : delta(leads.cur, leads.prev, count, "up")),
    // Заявок не было: цены нет, но это не «нет данных».
    price: figure("leadPrice", sum.leadPrice ? money(sum.leadPrice.cur) : sum.leadPriceProblem === "noLeads" ? "–" : null, sum.leadPrice && cash(sum.leadPrice.cur, sum.leadPrice.prev, "down")),
    spend: figure("spend", sum.spend && monies(sum.spend.cur), spend && cash(spend, single(sum.spend?.prev), null)),
    newClients: figure("newClients", newClients && count(newClients.cur), newClients && delta(newClients.cur, newClients.prev, count, "up")),
  };
}

function searchFigures({ seo }: ReportData) {
  const { cur, prev } = seo;
  const number = (key: "impressions" | "clicks"): Figure => ({ label: t(`hub.report.search.${key}`), value: cur && count(cur[key]), change: cur && delta(cur[key], prev?.[key], count, "up") });
  // Меньше место = лучше, поэтому стрелка вверх у меньшего числа.
  const place = cur?.position && prev?.position ? delta(-round(cur.position), -round(prev.position), decimal, "up") : null;
  const note = cur
    ? seo.until && (seo.problem === "delay" ? t("hub.report.notes.delay", { day: dayText(seo.until) }) : t("hub.report.notes.until", { platform: t("hub.report.platforms.search_console"), day: dayText(seo.until) }))
    : t(seo.problem === "notConnected" ? "hub.report.notes.siteNotConnected" : seo.problem === "delay" ? "hub.report.notes.delayAll" : "hub.report.notes.failed");
  return { rows: [{ label: t("hub.report.search.position"), value: cur?.position ? decimal(cur.position) : null, change: place }, number("impressions"), number("clicks")], note };
}
const round = (n: number) => Math.round(n * 10) / 10;

const weekday = (day: string, style: "short" | "long") => new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", weekday: style }).format(new Date(`${day}T00:00:00Z`)).replace(".", "");

/** Заявки по дням. В рапортах, отправленных до появления графика, его нет. */
function chart(data: ReportData) {
  const daily = data.leads.daily ?? [];
  const max = Math.max(0, ...daily.map((d) => d.leads));
  if (!max) return "";
  const month = reportKind(data.period) === "month";
  const best = daily.filter((d) => d.leads === max);
  const note = best.length === 1
    ? t("hub.report.best", { day: month ? dayText(best[0].day) : weekday(best[0].day, "long"), n: count(max), leads: t(`hub.report.leadForms.${new Intl.PluralRules("pl").select(max) as "one" | "few" | "many"}`) })
    : "";
  return section(
    t("hub.report.daily"),
    bars(periodDays(data.period).map((day) => ({
      label: !month ? weekday(day, "short") : (Number(day.slice(8)) - 1) % 7 ? "" : String(Number(day.slice(8))),
      value: daily.find((d) => d.day === day)?.leads ?? null,
    }))) + notes(note ? [note] : []),
    { band: true },
  );
}

export function reportLetter(input: {
  data: ReportData; clientName: string; recipients: { name: string }[]; profile: Sender; assets: string;
}) {
  const { data } = input;
  const kind = reportKind(data.period);
  const first = input.recipients.length === 1 ? input.recipients[0].name.trim().split(/\s+/)[0] : "";
  const name = first && vocative(first);
  const greeting = name ? t("hub.report.hello", { name }) : t("hub.report.greeting");
  const subject = reportSubject(data.period);
  const year = data.period.to.slice(0, 4);
  const period = kind === "month" ? reportPeriod(data.period) : `${reportPeriod(data.period)} ${year}`;
  const figures = leadFigures(data);
  const search = searchFigures(data);
  const files = pdfSources(data).map((s) => PDF_NAMES[s]);
  const attached = files.length ? t(files.length > 1 ? "hub.report.attached" : "hub.report.attachedOne", { files: files.join(", ") }) : "";
  const changed = [figures.leads, figures.price, figures.spend, figures.newClients, ...search.rows].some((f) => f.change);
  const crm = data.leads.basis === "crm" && data.leads.cur !== null ? t("hub.report.notes.fromCrm") : undefined;
  const html = automaticLetter({
    header: kind === "month" ? "raport-miesiac" : "raport-tydzien", subtitle: t("hub.report.subtitle"), greeting, name,
    facts: [{ label: t("hub.report.company"), value: input.clientName }, { label: t("hub.report.period"), value: period }],
    body: [
      section(figures.leads.label, hero({ ...figures.leads, note: crm }) + trio([figures.price, figures.spend, figures.newClients]) + notes([...figures.notes, ...(changed ? [t(`hub.report.compare.${kind}`)] : [])])),
      chart(data),
      section(t("hub.report.search.title"), rows(search.rows) + notes(search.note ? [search.note] : []), { cut: true }),
      attached && section(t("hub.report.files"), `<div style="padding-top:8px;font-size:15px;line-height:24px;color:${VOID}">${escapeHtml(attached).replace(/[\w-]+\.pdf/g, `<span style="white-space:nowrap">$&</span>`)}</div>`, { cut: true }),
      button(t("hub.report.ask"), `mailto:${input.profile.email}?subject=${encodeURIComponent(`Re: ${subject}`)}`),
    ].join(""),
    profile: input.profile, assets: input.assets,
  });
  // Простой текст: его видит почта без HTML и таймлайн «Raporty».
  const all = [figures.leads, figures.price, figures.spend, figures.newClients, ...search.rows.map((r) => ({ ...r, label: `Google: ${r.label}` }))];
  const text = [
    greeting, `${t("hub.report.company")} ${input.clientName}\n${t("hub.report.period")} ${period}`,
    all.map((f) => `${f.label}: ${f.value ?? t("hub.report.noData")}`).join("\n"),
    [...figures.notes, ...(search.note ? [search.note] : [])].join("\n"), attached,
  ];
  const bodyHtml = textToHtml(text.filter(Boolean).join("\n\n"));
  return { subject, html, bodyHtml, text: htmlToText(bodyHtml) };
}
