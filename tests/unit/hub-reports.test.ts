import { describe, expect, it } from "vitest";
import { groupReports, kindOf, parsePeriod, periodLabel, type ReportRow } from "@/lib/hub/poczta/reports";

describe("Период рапорта из темы", () => {
  it.each([
    ["Raport tygodniowy Google Ads, 14-20 grudnia", "2026-12-21", "2026-12-14", "2026-12-20", "week"],
    ["Raport 30 listopada – 6 grudnia 2026", "2026-12-07", "2026-11-30", "2026-12-06", "week"],
    ["Raport 28 grudnia - 3 stycznia", "2027-01-04", "2026-12-28", "2027-01-03", "week"],
    ["Raport Meta 07.12-13.12", "2026-12-14", "2026-12-07", "2026-12-13", "week"],
    ["Raport 2026-12-07 - 2026-12-13", "2026-12-14", "2026-12-07", "2026-12-13", "week"],
    ["Raport miesięczny Meta Ads, listopad", "2026-12-01", "2026-11-01", "2026-11-30", "month"],
    ["Raport za grudzień", "2027-01-02", "2026-12-01", "2026-12-31", "month"],
    ["Raport SEO luty 2024", "2026-12-01", "2024-02-01", "2024-02-29", "month"],
    ["Raport 11.2026", "2026-12-01", "2026-11-01", "2026-11-30", "month"],
    ["Raport 1-15 grudnia", "2026-12-16", "2026-12-01", "2026-12-15", "other"],
  ])("%s", (subject, sent, from, to, kind) => {
    const p = parsePeriod(subject, sent);
    expect(p).toEqual({ from, to });
    expect(kindOf(p)).toBe(kind);
  });
  it("непонятное не угадываем", () => {
    for (const s of ["Raport tygodniowy", "Raport z 5 grudnia", "Raport 31-32 grudnia", "Raport Marta i majówka", "Raport 12.5"]) expect(parsePeriod(s, "2026-12-21")).toBeNull();
    expect(periodLabel({ from: "2026-11-30", to: "2026-12-06" })).toBe("30 listopada – 6 grudnia");
    expect(periodLabel({ from: "2026-12-14", to: "2026-12-20" })).toBe("14–20 grudnia");
  });
});

describe("Таймлайн", () => {
  const row = (subject: string, day: string, patch: Partial<ReportRow> = {}): ReportRow => ({
    threadId: `${subject}${day}`, subject, recipients: [{ name: "Adam", email: "adam@x.example" }], status: "sent", sentAt: `${day}T07:00:00Z`,
    clientId: null, clientName: null, opened: 0, delivered: true, ...patch,
  });
  const missing = (rows: ReportRow[], today: string) =>
    groupReports(rows, today)[0].months.flatMap((m) => m.items).flatMap((x) => (x.type === "missing" ? [[x.period.from, x.late]] : []));
  const weekly = [row("Raport Google Ads 23-29 listopada", "2026-11-30"), row("Raport Google Ads 7-13 grudnia", "2026-12-14")];

  it("пропуск внутри ряда, опоздание следующего, без бесконечных напоминаний", () => {
    expect(missing(weekly, "2026-12-15")).toEqual([["2026-11-30", false]]);
    expect(missing(weekly, "2026-12-23")).toEqual([["2026-11-30", false]]);
    expect(missing(weekly, "2026-12-24")).toEqual([["2026-12-14", true], ["2026-11-30", false]]);
    expect(missing(weekly, "2027-02-01")).toEqual([["2026-11-30", false]]);
  });
  it("по одному рапорту и неровным неделям выводов нет", () => {
    expect(missing([weekly[0]], "2026-12-10")).toEqual([]);
    expect(missing([weekly[0], row("Raport Google Ads 8-14 grudnia", "2026-12-15")], "2026-12-16")).toEqual([]);
  });
  it("источник рекламы ряд не делит, недели и месяцы не мешают друг другу", () => {
    expect(missing([weekly[0], row("Raport Meta Ads 30 listopada - 6 grudnia", "2026-12-07"), weekly[1], row("Raport miesięczny, listopad", "2026-12-01")], "2026-12-15")).toEqual([]);
  });
  it("месяц тот, за который рапорт; без клиента у каждого адреса своя строка", () => {
    const [a, b] = groupReports([
      row("Raport miesięczny Meta Ads, listopad", "2026-12-01", { recipients: [{ name: "Adam", email: "adam@x.example" }, { name: "", email: "biuro@x.example" }], status: "bounced" }),
      row("Raport bez okresu", "2026-12-02"),
    ], "2026-12-03");
    expect(a.months.map((m) => m.month)).toEqual(["2026-12", "2026-11"]);
    expect(b).toMatchObject({ name: "biuro@x.example", count: 1, last: { state: "bounced" } });
  });
  it("у клиента одна строка, сколько бы адресов ни было", () => {
    const both = [{ name: "Adam", email: "adam@x.example" }, { name: "", email: "biuro@x.example" }];
    const client = { clientId: "k1", clientName: "Firma X" };
    const list = groupReports([row("Raport 11.2026", "2026-12-01", { ...client, recipients: both }), row("Raport 10.2026", "2026-11-02", client)], "2026-12-03");
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: "k1", name: "Firma X", emails: ["adam@x.example", "biuro@x.example"], count: 2 });
  });
});
