import { describe, expect, it } from "vitest";
import { kindOf, parsePeriod } from "@/lib/hub/poczta/reports";
import { reportLetter, reportRows, reportSubject } from "@/lib/hub/raporty/letter";
import { reportPdf } from "@/lib/hub/raporty/pdf";
import { gaps, hasNumbers, isComplete, isOver, lastPeriod, money, pdfSources, periodDays, shiftPeriod, totals, type AdsSource, type ReportData } from "@/lib/hub/raporty/report";

const period = { from: "2026-12-14", to: "2026-12-20" };
const ads = (patch: Partial<AdsSource> = {}): AdsSource => ({
  key: "meta", currency: "PLN", coverage: "full", problem: null, detail: null, until: null,
  cur: { spend: 90_000, impressions: 40_000, clicks: 900, leads: 20 }, prev: { spend: 80_000, impressions: 38_000, clicks: 800, leads: 16 },
  daily: periodDays(period).map((day) => ({ day, spend: 12_857, impressions: 5_714, clicks: 128, leads: 3 })),
  campaigns: [{ name: "Wesela, żółć i gęś", spend: 90_000, impressions: 40_000, clicks: 900, leads: 20 }], ...patch,
});
const noSite: ReportData["seo"] = { key: "search_console", coverage: "none", problem: "notConnected", detail: null, until: null, cur: null, prev: null, daily: [] };
const data = (patch: Partial<ReportData> = {}): ReportData => ({
  period, ads: [ads()], manualSpend: false, seo: noSite, leads: { basis: "platform", cur: 20, prev: 16 },
  newClients: { basis: "manual", cur: null, prev: null }, organic: { cur: null, prev: null }, ...patch,
});
const row = (d: ReportData, key: string) => reportRows(d).find((r) => r.key === key)!;
const profile = { email: "ivan@owoads.com", firstName: "Ivan", lastName: "Test", title: "", phone: "" };

describe("Период", () => {
  it("последняя полная неделя и месяц, сдвиг", () => {
    expect(lastPeriod("week", "2026-12-24")).toEqual(period);
    expect(lastPeriod("week", "2026-12-21")).toEqual(period);
    expect(lastPeriod("week", "2026-12-20")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(lastPeriod("month", "2027-01-01")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(shiftPeriod({ from: "2027-01-01", to: "2027-01-31" }, "month", 1)).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(isOver(period, "2026-12-20")).toBe(false);
    expect(isOver(period, "2026-12-21")).toBe(true);
  });
  it("таймлайн «Raporty» узнаёт период по теме, которую мы пишем", () => {
    for (const [p, sent] of [
      [period, "2026-12-21"], [{ from: "2026-11-30", to: "2026-12-06" }, "2026-12-07"], [{ from: "2026-12-28", to: "2027-01-03" }, "2027-01-04"],
      [{ from: "2026-12-01", to: "2026-12-31" }, "2027-01-02"], [{ from: "2026-05-01", to: "2026-05-31" }, "2026-06-01"],
    ] as const) {
      expect(parsePeriod(reportSubject(p), sent)).toEqual(p);
      expect(kindOf(p)).not.toBe("other");
    }
  });
});

describe("Итоги", () => {
  it("расход, цена лида и сравнение", () => {
    expect(totals(data())).toEqual({
      spend: { cur: [{ currency: "PLN", grosze: 90_000 }], prev: [{ currency: "PLN", grosze: 80_000 }] },
      leadPrice: { cur: { currency: "PLN", grosze: 4_500 }, prev: { currency: "PLN", grosze: 5_000 } }, leadPriceProblem: null,
    });
  });
  it("нет данных: ни одного нуля, причина написана", () => {
    const empty = data({ ads: [], leads: { basis: "platform", cur: null, prev: null } });
    expect(hasNumbers(empty)).toBe(false);
    expect(pdfSources(empty)).toEqual([]);
    for (const r of reportRows(empty)) {
      expect(r.missing).toBe(true);
      expect(r.value).toBe("brak danych");
      expect(r.notes.join()).not.toMatch(/\b0\b/);
    }
  });
  it("настоящий ноль остаётся нулём", () => {
    const zero = data({ ads: [ads({ cur: { spend: 0, impressions: 0, clicks: 0, leads: 0 } })], leads: { basis: "platform", cur: 0, prev: null }, newClients: { basis: "crm", cur: 0, prev: 2 } });
    expect(row(zero, "spend")).toMatchObject({ missing: false });
    expect(row(zero, "spend").value).toMatch(/^0\s*zł$/);
    expect(row(zero, "newClients")).toMatchObject({ missing: false, value: "0" });
    expect(row(zero, "leadPrice").value).not.toMatch(/\d/);
  });
  it("один источник не отдал данные: сумма без него, сравнения нет, сам не отправится", () => {
    const d = data({ ads: [ads(), ads({ key: "google", coverage: "none", problem: "error", detail: "x", cur: null, prev: null })] });
    expect(totals(d).spend!.prev).toEqual([]);
    expect(row(d, "spend").notes.join()).toContain("Google Ads");
    expect(gaps(d).map((s) => s.key)).toEqual(["google", "search_console"]);
    expect(isComplete(d)).toBe(false);
    expect(isComplete(data())).toBe(true);
    expect(isComplete(data({ manualSpend: true }))).toBe(false);
    expect(pdfSources(d)).toEqual(["meta"]);
  });
  it("злотые и евро не складываем, неполный расход на заявки CRM не делим", () => {
    const mixed = totals(data({ ads: [ads(), ads({ key: "google", currency: "EUR" })] }));
    expect(mixed.spend!.cur).toHaveLength(2);
    expect(mixed).toMatchObject({ leadPrice: null, leadPriceProblem: "currencies" });
    const partial = data({ ads: [ads({ coverage: "partial", problem: "stale", until: "2026-12-17" })], leads: { basis: "crm", cur: 9, prev: null } });
    expect(totals(partial)).toMatchObject({ leadPrice: null, leadPriceProblem: "partial" });
    expect(row(partial, "spend").notes.join()).toContain("17 grudnia");
  });
  it("обычная задержка Google Search отправке не мешает, но в письме видна", () => {
    const seo = { ...noSite, coverage: "partial" as const, problem: "delay" as const, until: "2026-12-18", cur: { clicks: 40, impressions: 900, position: 7.2 } };
    expect(isComplete(data({ seo }))).toBe(true);
    expect(row(data({ seo }), "search").notes.join()).toContain("18 grudnia");
  });
  it("деньги", () => {
    expect(money({ grosze: 740, currency: "PLN" }).replace(/\s/g, " ")).toBe("7,40 zł");
    expect(money({ grosze: 1_240_00, currency: "PLN" }).replace(/\s/g, " ")).toBe("1 240 zł");
  });
});

describe("Письмо и PDF", () => {
  it("один рапорт на все источники, чужой текст не становится разметкой", () => {
    const letter = reportLetter({ data: data(), clientName: "<b>Fala</b>", note: "Uwaga <script>x</script>", recipients: [{ name: "Marta Wiśniewska" }], profile, assets: "/hub" });
    expect(letter.subject).toBe("Raport tygodniowy, 14–20 grudnia");
    expect(letter.html).toContain("Marto");
    expect(letter.html).not.toContain("<script>");
    expect(letter.html).not.toContain("<b>Fala");
    expect(letter.text).toContain("meta-ads.pdf");
    expect(letter.text).not.toContain("google-ads.pdf");
    const two = reportLetter({ data: data(), clientName: "Fala", note: "", recipients: [{ name: "Marta" }, { name: "Paweł" }], profile, assets: "/hub" });
    expect(two.text).not.toMatch(/Marto|Pawle/);
  });
  it("PDF собирается с польскими буквами, длинный список кампаний переходит на новую страницу", async () => {
    const small = Buffer.from(await reportPdf(data(), "meta", "Kwiaciarnia Żółć"));
    expect(small.subarray(0, 5).toString()).toBe("%PDF-");
    const pages = (b: Buffer) => b.toString("latin1").match(/\/Type \/Page\b/g)!.length;
    expect(pages(small)).toBe(1);
    const campaigns = Array.from({ length: 60 }, (_, i) => ({ name: `Kampania ${i}`, spend: 100, impressions: 10, clicks: 1, leads: 0 }));
    expect(pages(Buffer.from(await reportPdf(data({ ads: [ads({ campaigns })] }), "meta", "X")))).toBeGreaterThan(1);
  });
});
