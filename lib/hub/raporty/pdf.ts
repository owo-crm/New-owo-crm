import path from "node:path";
import PDFDocument from "pdfkit";
import { LOGO_VIEWBOX, MARK_BOTTOM, MARK_S, MARK_TOP, WORDMARK } from "../../brand/owo-mark.ts";
import { t } from "../../i18n.ts";
import { dayText, reportKind, reportPeriod } from "./letter.ts";
import { count, decimal, money, type AdsSource, type ReportData, type SeoSource, type SourceKey } from "./report.ts";

/**
 * PDF одного источника на A4, в цветах письма «papier». Рисуем сами (pdfkit): Chromium на сервере нет.
 * Шрифты в app/fonts/pdf: те же General Sans и Inter, но обычным TTF, из woff2 pdfkit польские буквы не встраивает.
 */
const BG = "#EDEDE8";
const INK = "#07070A";
const SOFT = "#4A4A55";
const LINE = "#C4C4CC";
const BRAND = "#2B2BFF";
const M = 48;
const W = 595.28;
const H = 841.89;
const INNER = W - 2 * M;
const BOTTOM = H - 62;
const GAP = 28;
const font = (file: string) => path.join(process.cwd(), "app/fonts/pdf", file);

type Doc = PDFKit.PDFDocument;
type Figure = { label: string; value: string };
type Bar = { day: string; value: number };
type Column = { label: string; width: number; right?: boolean };

export function reportPdf(data: ReportData, source: SourceKey, clientName: string): Promise<Uint8Array> {
  const found = source === "search_console" ? data.seo : data.ads.find((a) => a.key === source);
  if (!found?.cur) return Promise.reject(new Error("no_data"));
  const platform = t(`hub.report.platforms.${source}`);
  const doc = new PDFDocument({
    size: "A4", margin: 0, bufferPages: true, autoFirstPage: false, lang: "pl",
    info: { Title: `${platform}, ${clientName}, ${periodWithYear(data)}`, Author: "OWO Ads" },
  });
  doc.registerFont("h", font("GeneralSans-Semibold.ttf"));
  doc.registerFont("t", font("Inter-Regular.ttf"));
  doc.on("pageAdded", () => void doc.rect(0, 0, W, H).fill(BG));
  const done = new Promise<Uint8Array>((resolve, reject) => {
    const parts: Buffer[] = [];
    doc.on("data", (c: Buffer) => parts.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(parts))));
    doc.on("error", reject);
  });
  doc.addPage();
  header(doc, platform, clientName, data, found.until);
  if (found.key === "search_console") seoPage(doc, found);
  else adsPage(doc, found, platform);
  footers(doc);
  doc.end();
  return done;
}

const text = (doc: Doc, s: string, x: number, y: number, o: { size: number; bold?: boolean; color?: string; width?: number; align?: "left" | "right" | "center" }) => {
  doc.font(o.bold ? "h" : "t").fontSize(o.size).fillColor(o.color ?? INK);
  // Своё обрезание вместо переноса: строки таблицы одной высоты при любом названии кампании.
  let line = s;
  if (o.width) while (line.length > 1 && doc.widthOfString(line) > o.width) line = `${line.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  const at = o.width && o.align && o.align !== "left" ? x + (o.width - doc.widthOfString(line)) / (o.align === "center" ? 2 : 1) : x;
  doc.text(line, at, y, { lineBreak: false });
};

/** В письме год понятен из даты, а файл могут открыть через год. */
const periodWithYear = (data: ReportData) => (reportKind(data.period) === "month" ? reportPeriod(data.period) : `${reportPeriod(data.period)} ${data.period.to.slice(0, 4)}`);

function header(doc: Doc, platform: string, clientName: string, data: ReportData, until: string | null) {
  const scale = 104 / LOGO_VIEWBOX.w;
  doc.save().translate(M, M).scale(scale).translate(-LOGO_VIEWBOX.x, -LOGO_VIEWBOX.y);
  for (const shape of [MARK_TOP, MARK_S, MARK_BOTTOM, WORDMARK]) doc.path(shape).fill(INK, "even-odd");
  doc.restore();
  text(doc, platform, M, 112, { size: 38, bold: true, width: INNER });
  text(doc, clientName, M, 164, { size: 14, width: INNER });
  text(doc, [periodWithYear(data), until && t("hub.report.pdf.until", { day: dayText(until) })].filter(Boolean).join(". "), M, 184, { size: 11, color: SOFT, width: INNER });
}

/** Главные цифры: первая крупно, остальные в ряд под ней. */
function figures(doc: Doc, [main, ...rest]: Figure[], y: number) {
  doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.75).stroke(LINE);
  text(doc, main.label, M, y + 16, { size: 11, color: SOFT });
  text(doc, main.value, M, y + 32, { size: 46, bold: true, width: INNER });
  const w = INNER / rest.length;
  rest.forEach((f, i) => {
    text(doc, f.label, M + i * w, y + 100, { size: 10, color: SOFT, width: w - 10 });
    text(doc, f.value, M + i * w, y + 115, { size: 18, bold: true, width: w - 10 });
  });
  return y + 158;
}

/** Столбики по дням, одна серия. Подпись только у самого высокого: он и есть ответ на вопрос «какой день лучший». */
function bars(doc: Doc, title: string, list: Bar[], format: (n: number) => string, y: number, height: number, left = M, inner = INNER) {
  text(doc, title, left, y, { size: 13, bold: true });
  const top = y + 38;
  const base = top + height;
  const step = inner / list.length;
  const width = Math.min(26, step - 2);
  const max = Math.max(...list.map((b) => b.value));
  const best = max > 0 ? list.findIndex((b) => b.value === max) : -1;
  const every = Math.ceil(list.length / (inner < INNER && list.length > 7 ? 6 : 8));
  list.forEach((b, i) => {
    const x = left + i * step + (step - width) / 2;
    const h = max ? (b.value / max) * height : 0;
    if (h > 0) {
      const r = Math.min(4, h, width / 2);
      doc.moveTo(x, base).lineTo(x, base - h + r).quadraticCurveTo(x, base - h, x + r, base - h)
        .lineTo(x + width - r, base - h).quadraticCurveTo(x + width, base - h, x + width, base - h + r).lineTo(x + width, base).fill(BRAND);
    }
    if (i === best) {
      const label = format(b.value);
      const w = doc.font("h").fontSize(10).widthOfString(label);
      text(doc, label, Math.max(left, Math.min(left + inner - w, x + width / 2 - w / 2)), base - h - 15, { size: 10, bold: true });
    }
    if (i % every === 0) {
      const label = list.length <= 7 ? new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", weekday: "short" }).format(new Date(`${b.day}T00:00:00Z`)) : String(Number(b.day.slice(8)));
      text(doc, label, x + width / 2 - 25, base + 6, { size: 9, color: SOFT, width: 50, align: "center" });
    }
  });
  doc.moveTo(left, base).lineTo(left + inner, base).lineWidth(0.75).stroke(LINE);
  return base + 40;
}

function adsPage(doc: Doc, s: AdsSource, platform: string) {
  const p = (key: "spend" | "leads" | "leadPrice" | "clicks" | "impressions" | "spendDaily" | "leadsDaily" | "campaigns" | "campaign" | "noCampaigns") => t(`hub.report.pdf.${key}`);
  const cur = s.cur!;
  const cash = (grosze: number) => money({ grosze: Math.round(grosze), currency: s.currency });
  const price = (x: { spend: number; leads: number }) => (x.leads ? cash(x.spend / x.leads) : "–");
  let y = figures(doc, [
    { label: p("spend"), value: cash(cur.spend) }, { label: p("leads"), value: count(cur.leads) }, { label: p("leadPrice"), value: price(cur) },
    { label: p("clicks"), value: count(cur.clicks) }, { label: p("impressions"), value: count(cur.impressions) },
  ], 216);
  // Разные величины: два графика рядом, а не две шкалы на одном. Из одних нулей график не рисуем.
  const charts = [
    { on: cur.spend, title: p("spendDaily"), list: s.daily.map((d) => ({ day: d.day, value: d.spend })), format: cash },
    { on: cur.leads, title: p("leadsDaily"), list: s.daily.map((d) => ({ day: d.day, value: d.leads })), format: count },
  ].filter((c) => c.on);
  const w = (INNER - GAP * (charts.length - 1)) / charts.length;
  y = Math.max(y, ...charts.map((c, i) => bars(doc, c.title, c.list, c.format, y, 110, M + i * (w + GAP), w)));

  const columns: Column[] = [
    { label: p("campaign"), width: INNER - 280 }, { label: p("spend"), width: 78, right: true }, { label: p("clicks"), width: 70, right: true },
    { label: p("leads"), width: 52, right: true }, { label: p("leadPrice"), width: 80, right: true },
  ];
  const line = (cells: string[], at: number, head = false) => {
    let x = M;
    columns.forEach((c, i) => {
      text(doc, cells[i], c.right ? x + 6 : x, at, { size: head ? 9 : 10.5, color: head ? SOFT : INK, width: c.width - 6, align: c.right ? "right" : "left" });
      x += c.width;
    });
  };
  const head = (at: number) => {
    line(columns.map((c) => c.label), at, true);
    return at + 17;
  };
  if (y > BOTTOM - 90) y = nextPage(doc);
  text(doc, p("campaigns"), M, y, { size: 13, bold: true });
  y += 26;
  if (!s.campaigns.length) {
    text(doc, p("noCampaigns"), M, y, { size: 11, color: SOFT });
    y += 22;
  } else {
    y = head(y);
    for (const c of s.campaigns) {
      if (y > BOTTOM - 24) y = head(nextPage(doc));
      doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.5).stroke(LINE);
      line([c.name, cash(c.spend), count(c.clicks), count(c.leads), price(c)], y + 7);
      y += 26;
    }
  }
  if (y > BOTTOM - 14) y = nextPage(doc);
  text(doc, t("hub.report.pdf.leadsNote", { platform }), M, y + 8, { size: 9, color: SOFT, width: INNER });
}

function seoPage(doc: Doc, s: SeoSource) {
  const p = (key: "clicks" | "impressions" | "position" | "clicksDaily" | "impressionsDaily" | "positionNote") => t(`hub.report.pdf.${key}`);
  const cur = s.cur!;
  let y = figures(doc, [
    { label: p("clicks"), value: count(cur.clicks) }, { label: p("impressions"), value: count(cur.impressions) },
    { label: p("position"), value: cur.position === null ? "–" : decimal(cur.position) },
  ], 216);
  if (cur.clicks) y = bars(doc, p("clicksDaily"), s.daily.map((d) => ({ day: d.day, value: d.clicks })), count, y, 110);
  if (cur.impressions) y = bars(doc, p("impressionsDaily"), s.daily.map((d) => ({ day: d.day, value: d.impressions })), count, y, 110);
  text(doc, p("positionNote"), M, y + 4, { size: 9, color: SOFT, width: INNER });
}

const nextPage = (doc: Doc) => {
  doc.addPage();
  return M;
};

function footers(doc: Doc) {
  const { count: total } = doc.bufferedPageRange();
  for (let i = 0; i < total; i++) {
    doc.switchToPage(i);
    text(doc, t("hub.signature.cities"), M, H - 44, { size: 9, color: SOFT });
    if (total > 1) text(doc, t("hub.report.pdf.page", { n: i + 1, total }), W - M - 100, H - 44, { size: 9, color: SOFT, width: 100, align: "right" });
  }
}
