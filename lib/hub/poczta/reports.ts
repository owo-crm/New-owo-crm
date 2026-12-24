import { addDays, addMonths } from "../calendar.ts";
import { warsawDay } from "./time.ts";
import type { Person } from "./types.ts";

/**
 * Рапорты по клиентам и месяцам. Период и вид рапорта узнаём из темы письма: отдельного поля у почты нет.
 * Чего из темы не понять, то не угадываем: рапорт встаёт на месяц отправки, пропуски для него не ищем.
 */
export type ReportRow = {
  threadId: string; subject: string; recipients: Person[]; status: "sent" | "bounced"; sentAt: string;
  clientId: string | null; clientName: string | null; opened: number; delivered: boolean;
};
export type Period = { from: string; to: string };
export type Kind = "week" | "month" | "other";
export type Report = {
  type: "report"; threadId: string; subject: string; kind: Kind; period: Period | null; sentAt: string;
  state: "sent" | "delivered" | "opened" | "bounced";
};
/** late: последний ожидаемый рапорт, срок которого уже прошёл. Иначе пропуск между двумя отправленными. */
export type Missing = { type: "missing"; kind: Kind; period: Period; late: boolean };
export type ReportClient = {
  /** id клиента, а без клиента адрес */
  key: string; name: string; clientId: string | null; emails: string[]; count: number; missing: number;
  last: Report; months: { month: string; items: (Report | Missing)[] }[];
};

const MONTHS = [
  "stycz(?:eń|nia|niu)|sty", "lut(?:y|ego|ym)|lut", "mar(?:zec|ca|cu)|mar", "kwie(?:cień|tnia|tniu)|kwi", "maj(?:a|u)?",
  "czerw(?:iec|ca|cu)|cze", "lip(?:iec|ca|cu)|lip", "sierp(?:ień|nia|niu)|sie", "wrze(?:sień|śnia|śniu)|wrz", "październik(?:a|u)?|paź",
  "listopad(?:a|u|zie)?|lis", "grud(?:zień|nia|niu)|gru",
];
const NAME = `(${MONTHS.join("|")})(?![\\p{L}])`;
const YEAR = "(?:[\\s,.]+(20\\d\\d))?";
const DASH = "\\s*(?:-|–|—|do)\\s*";
const NAMED_RANGE = new RegExp(`(?<!\\d)(\\d{1,2})\\.?(?:\\s+${NAME}${YEAR})?${DASH}(\\d{1,2})\\.?\\s+${NAME}${YEAR}`, "iu");
const DOT_RANGE = new RegExp(`(?<![\\d.])(\\d{1,2})\\.(\\d{1,2})(?:\\.(20\\d\\d))?\\.?${DASH}(\\d{1,2})\\.(\\d{1,2})(?:\\.(20\\d\\d))?(?!\\d)`, "u");
const ISO_RANGE = new RegExp(`(20\\d\\d-\\d\\d-\\d\\d)${DASH}(20\\d\\d-\\d\\d-\\d\\d)`, "u");
const NAMED_MONTH = new RegExp(`(?<![\\p{L}\\d])${NAME}${YEAR}`, "iu");
const NUMBER_MONTH = /(?<![\d.-])(?:(0[1-9]|1[0-2])[./](20\d\d)|(20\d\d)-(0[1-9]|1[0-2]))(?![\d.-])/;

const monthNumber = (name: string) => MONTHS.findIndex((m) => new RegExp(`^(?:${m})$`, "iu").test(name)) + 1;
const day = (y: number, m: number, d: number) => {
  const text = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text ? text : null;
};
const length = (p: Period) => (Date.parse(p.to) - Date.parse(p.from)) / 86_400_000 + 1;
const wholeMonth = (y: number, m: number): Period => {
  const from = day(y, m, 1)!;
  return { from, to: addDays(addMonths(from, 1), -1) };
};

/** Год в теме обычно не пишут: берём последний, при котором период начался до отправки. */
export function parsePeriod(subject: string, sentDay: string): Period | null {
  const sentYear = Number(sentDay.slice(0, 4));
  const latest = (make: (year: number) => Period | null) => {
    for (const year of [sentYear, sentYear - 1]) {
      const p = make(year);
      if (p && p.from <= sentDay) return p;
    }
    return null;
  };
  const range = (d1: number, m1: number, y1: string | undefined, d2: number, m2: number, y2: string | undefined) => {
    const make = (year: number): Period | null => {
      const from = day(y1 ? Number(y1) : m1 > m2 ? year - 1 : year, m1, d1);
      const to = day(year, m2, d2);
      return from && to && from <= to && length({ from, to }) <= 100 ? { from, to } : null;
    };
    return y2 ? make(Number(y2)) : latest(make);
  };
  let m = ISO_RANGE.exec(subject);
  if (m) return m[1] <= m[2] && length({ from: m[1], to: m[2] }) <= 100 ? { from: m[1], to: m[2] } : null;
  m = NAMED_RANGE.exec(subject);
  if (m) {
    const end = monthNumber(m[5]);
    return range(Number(m[1]), m[2] ? monthNumber(m[2]) : end, m[3], Number(m[4]), end, m[6]);
  }
  m = DOT_RANGE.exec(subject);
  if (m) return range(Number(m[1]), Number(m[2]), m[3], Number(m[4]), Number(m[5]), m[6]);
  m = NUMBER_MONTH.exec(subject);
  if (m) return wholeMonth(Number(m[2] ?? m[3]), Number(m[1] ?? m[4]));
  // «за 5 grudnia» без диапазона: это день, а не месяц.
  if (/\d\s+$/u.test(subject.slice(0, NAMED_MONTH.exec(subject)?.index ?? 0))) return null;
  m = NAMED_MONTH.exec(subject);
  if (!m) return null;
  const month = monthNumber(m[1]);
  return m[2] ? wholeMonth(Number(m[2]), month) : latest((year) => wholeMonth(year, month));
}

const isWholeMonth = (p: Period) => p.from.endsWith("-01") && p.to === addDays(addMonths(p.from, 1), -1);
export const kindOf = (p: Period | null): Kind => (!p ? "other" : isWholeMonth(p) ? "month" : length(p) === 7 ? "week" : "other");
const next = (p: Period, kind: Kind): Period => {
  if (kind === "week") return { from: addDays(p.from, 7), to: addDays(p.to, 7) };
  const from = addMonths(p.from, 1);
  return { from, to: addDays(addMonths(from, 1), -1) };
};

/** Пропуски ищем только в рядах, которые точно повторяются: один шаг (неделя или месяц), не меньше двух рапортов. Рапорт общий на все источники (реклама, органика, Google Search), по ним его не делим. */
function findMissing(reports: Report[], today: string): Missing[] {
  const series = new Map<Kind, Report[]>();
  for (const r of reports) {
    if (r.period && r.kind !== "other") series.set(r.kind, [...(series.get(r.kind) ?? []), r]);
  }
  return [...series.values()].flatMap((list) => {
    const { kind } = list[0];
    const have = new Set(list.map((r) => r.period!.from));
    const sorted = list.toSorted((a, b) => a.period!.from.localeCompare(b.period!.from));
    const last = sorted.at(-1)!.period!;
    if (have.size < 2) return [];
    const found: Missing[] = [];
    let p = sorted[0].period!;
    for (let i = 0; i < 120 && p.from < last.from; i++) {
      if (!have.has(p.from)) found.push({ type: "missing", kind, period: p, late: false });
      p = next(p, kind);
    }
    // Недели то с понедельника, то с воскресенья: ряд не ровный, выводов не делаем.
    if (p.from !== last.from) return [];
    const lag = Math.max(...list.map((r) => Math.min(15, Math.max(0, length({ from: r.period!.to, to: warsawDay(new Date(r.sentAt)) }) - 1))));
    const expected = next(last, kind);
    const deadline = addDays(expected.to, lag + 2);
    // Долго нет рапортов: скорее всего, их больше не заказывают. Напоминаем один период, не вечно.
    if (today > deadline && today <= addDays(deadline, kind === "week" ? 7 : 31)) found.push({ type: "missing", kind, period: expected, late: true });
    return found;
  });
}

const dayOf = (x: Report | Missing) => x.period?.to ?? (x.type === "report" ? warsawDay(new Date(x.sentAt)) : "");

/** Получатель рапорта и есть клиент: одна строка на клиента, сколько бы адресов у него ни было. Адрес без клиента стоит сам по себе. */
export function groupReports(rows: ReportRow[], today: string): ReportClient[] {
  const groups = new Map<string, ReportRow[]>();
  for (const row of rows.toSorted((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt))) {
    for (const key of row.clientId ? [row.clientId] : new Set(row.recipients.map((r) => r.email))) groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([key, own]) => {
    const { clientId, clientName } = own[0];
    const people = own.flatMap((r) => r.recipients).filter((r) => clientId || r.email === key);
    const reports = own.map((r): Report => {
      const period = parsePeriod(r.subject, warsawDay(new Date(r.sentAt)));
      return {
        type: "report", threadId: r.threadId, subject: r.subject, kind: kindOf(period), period, sentAt: r.sentAt,
        state: r.status === "bounced" ? "bounced" : r.opened ? "opened" : r.delivered ? "delivered" : "sent",
      };
    });
    const missing = findMissing(reports, today);
    const months = new Map<string, (Report | Missing)[]>();
    for (const item of [...reports, ...missing].sort((a, b) => dayOf(b).localeCompare(dayOf(a)))) {
      const month = dayOf(item).slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), item]);
    }
    return {
      key, clientId, name: clientName ?? (people.find((p) => p.name)?.name || key), emails: [...new Set(people.map((p) => p.email))],
      count: reports.length, missing: missing.length,
      last: reports[0], months: [...months].map(([month, items]) => ({ month, items })),
    };
  });
}

const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
/** «grudzień 2026» */
export const monthLabel = (month: string) => fmt(`${month}-01`, { month: "long", year: "numeric" });
/** «listopad», «14–20 grudnia», «30 listopada – 6 grudnia» */
export function periodLabel(p: Period) {
  if (isWholeMonth(p)) return fmt(p.from, { month: "long" });
  const end = fmt(p.to, { day: "numeric", month: "long" });
  return p.from.slice(0, 7) === p.to.slice(0, 7) ? `${Number(p.from.slice(8))}–${end}` : `${fmt(p.from, { day: "numeric", month: "long" })} – ${end}`;
}

/** Рапорт этому клиенту за тот же период, который уже дошёл или в пути. except: ветка самого проверяемого рапорта. */
export function sentReport(people: ReportClient[], clientId: string, period: Period, except: string | null = null): { threadId: string; sentAt: string } | null {
  const items = people.find((p) => p.clientId === clientId)?.months.flatMap((m) => m.items) ?? [];
  const found = items.find((x) => x.type === "report" && x.threadId !== except && x.state !== "bounced" && x.period?.from === period.from && x.period.to === period.to);
  return found?.type === "report" ? { threadId: found.threadId, sentAt: found.sentAt } : null;
}
