import { addDays, addMonths } from "../calendar.ts";
import type { Kind, Period } from "../poczta/reports.ts";

/**
 * Рапорт клиента за период: типы и правила без базы (можно и в браузере).
 * Главное правило: нет данных → null и причина. Ноль только там, где источник ответил, что было ноль.
 */
export const PDF_SOURCES = ["meta", "google", "search_console"] as const;
export type SourceKey = (typeof PDF_SOURCES)[number];
export type AdsKey = Exclude<SourceKey, "search_console">;
/** full: весь период; partial: только до дня until; none: ничего. */
export type Coverage = "full" | "partial" | "none";
/** notConnected: аккаунта нет; never: ещё не загружали; error: загрузка падает; stale: давно не обновлялось; delay: Google отдаёт данные с задержкой; currency: часть аккаунтов в другой валюте не вошла. */
export type Problem = "notConnected" | "never" | "error" | "stale" | "delay" | "currency";

type Base = { coverage: Coverage; problem: Problem | null; detail: string | null; until: string | null };
export type AdSum = { spend: number; impressions: number; clicks: number; leads: number };
export type AdsSource = Base & {
  key: AdsKey; currency: string; cur: AdSum | null; prev: AdSum | null;
  daily: ({ day: string } & AdSum)[]; campaigns: ({ name: string } & AdSum)[];
};
export type SeoSum = { clicks: number; impressions: number; position: number | null };
export type SeoSource = Base & { key: "search_console"; cur: SeoSum | null; prev: SeoSum | null; daily: { day: string; clicks: number; impressions: number }[] };

export type ReportData = {
  period: Period;
  ads: AdsSource[];
  /** В CRM есть расходы, вписанные вручную суммой за месяц: по дням их не разложить, в рапорт они не входят. */
  manualSpend: boolean;
  seo: SeoSource;
  /** Заявки из рекламы: из CRM клиента, если она их видит, иначе по данным самих платформ. */
  leads: { basis: "crm" | "platform"; cur: number | null; prev: number | null };
  /** manual: вписал партнёр, потому что CRM клиента к Hub не привязана. */
  newClients: { basis: "crm" | "manual"; cur: number | null; prev: number | null };
  organic: { cur: number | null; prev: number | null };
};

/* ───────────── Период ───────────── */

export type ReportKind = Exclude<Kind, "other">;
/** Последняя полная неделя (понедельник–воскресенье) или последний полный месяц. */
export function lastPeriod(kind: ReportKind, today: string): Period {
  if (kind === "month") {
    const from = addMonths(`${today.slice(0, 7)}-01`, -1);
    return { from, to: addDays(addMonths(from, 1), -1) };
  }
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -weekday - 7);
  return { from, to: addDays(from, 6) };
}
export function shiftPeriod(p: Period, kind: ReportKind, n: number): Period {
  const from = kind === "month" ? addMonths(p.from, n) : addDays(p.from, 7 * n);
  return periodFrom(kind, from);
}
export const periodFrom = (kind: ReportKind, from: string): Period => {
  if (kind === "week") return { from, to: addDays(from, 6) };
  const first = `${from.slice(0, 7)}-01`;
  return { from: first, to: addDays(addMonths(first, 1), -1) };
};
/** Период уже закончился: рапорт за незакрытую неделю был бы неполным. */
export const isOver = (p: Period, today: string) => p.to < today;
/** Такой же период перед этим: с ним сравниваем. */
export const previousPeriod = (p: Period, kind: ReportKind) => shiftPeriod(p, kind, -1);
export const periodDays = (p: Period) => {
  const days: string[] = [];
  for (let d = p.from; d <= p.to; d = addDays(d, 1)) days.push(d);
  return days;
};

/* ───────────── Итоги ───────────── */

export type Money = { grosze: number; currency: string };
export type Totals = {
  /** По одной сумме на валюту: злотые и евро не складываем. */
  spend: { cur: Money[]; prev: Money[] } | null;
  leadPrice: { cur: Money; prev: Money | null } | null;
  /** Почему цены лида нет, хотя расходы есть. */
  leadPriceProblem: "noLeads" | "currencies" | "partial" | "noData" | null;
};

const byCurrency = (list: { currency: string; spend: number }[]) => {
  const sums = new Map<string, number>();
  for (const x of list) sums.set(x.currency, (sums.get(x.currency) ?? 0) + x.spend);
  return [...sums].map(([currency, grosze]) => ({ currency, grosze }));
};

export function totals(data: ReportData): Totals {
  const known = data.ads.filter((a) => a.cur);
  if (!known.length) return { spend: null, leadPrice: null, leadPriceProblem: "noData" };
  // Сравнение честное, только если оба периода полные у всех источников.
  const comparable = data.ads.every((a) => a.coverage === "full" && a.prev);
  const cur = byCurrency(known.map((a) => ({ currency: a.currency, spend: a.cur!.spend })));
  const prev = comparable ? byCurrency(known.map((a) => ({ currency: a.currency, spend: a.prev!.spend }))) : [];
  const spend = { cur, prev };
  if (cur.length > 1) return { spend, leadPrice: null, leadPriceProblem: "currencies" };
  // Заявки CRM известны за весь период, а расходы нет: делить одно на другое нельзя.
  if (data.leads.basis === "crm" && data.ads.some((a) => a.coverage !== "full")) return { spend, leadPrice: null, leadPriceProblem: "partial" };
  if (data.leads.cur === null) return { spend, leadPrice: null, leadPriceProblem: "noData" };
  if (!data.leads.cur) return { spend, leadPrice: null, leadPriceProblem: "noLeads" };
  const price = (m: Money, n: number) => ({ currency: m.currency, grosze: Math.round(m.grosze / n) });
  return {
    spend, leadPriceProblem: null,
    leadPrice: { cur: price(cur[0], data.leads.cur), prev: prev.length === 1 && data.leads.prev ? price(prev[0], data.leads.prev) : null },
  };
}

/** Источники, из-за которых цифры в рапорте неполные. Обычная задержка Google Search сюда не входит. */
export const gaps = (data: ReportData) => [...data.ads, data.seo].filter((s) => s.coverage !== "full" && s.problem !== "delay");
export const hasNumbers = (data: ReportData) => data.ads.some((a) => a.cur) || data.seo.cur !== null;
/** Можно ли отправить без человека: есть реклама или поиск, и ни один подключённый источник не подвёл. */
export const isComplete = (data: ReportData) => hasNumbers(data) && !data.manualSpend && gaps(data).every((s) => s.problem === "notConnected");

/** По источнику отдельный PDF, только если в нём есть цифры. */
export const pdfSources = (data: ReportData): SourceKey[] => [...data.ads.filter((a) => a.cur).map((a) => a.key), ...(data.seo.cur ? [data.seo.key] : [])];
export const PDF_NAMES: Record<SourceKey, string> = { meta: "meta-ads.pdf", google: "google-ads.pdf", search_console: "google-search.pdf" };

/* ───────────── Как показать ───────────── */

export const count = (n: number) => new Intl.NumberFormat("pl-PL", { useGrouping: "always" } as Intl.NumberFormatOptions).format(n);
export const decimal = (n: number) => new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
/** Мелкие суммы с грошами, крупные без: «7,40 zł», «1 240 zł». */
export const money = (m: Money) =>
  new Intl.NumberFormat("pl-PL", {
    style: "currency", currency: m.currency, useGrouping: "always",
    ...(m.grosze % 100 === 0 || Math.abs(m.grosze) >= 100_00 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2 }),
  } as Intl.NumberFormatOptions).format(m.grosze / 100);
export const monies = (list: Money[]) => list.map(money).join(" + ");

export type ReportStatus = "draft" | "sending" | "sent" | "unknown";
export type ReportRecipient = { id: string; name: string; email: string; on: boolean };
export type AutoProblem = "" | "data" | "recipients" | "send";
