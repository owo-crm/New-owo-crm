import { describe, expect, it } from "vitest";
import { kindOf, parsePeriod } from "@/lib/hub/poczta/reports";
import { leadFigures, reportLetter, reportSubject } from "@/lib/hub/raporty/letter";
import { reportPdf } from "@/lib/hub/raporty/pdf";
import { settlementLetter } from "@/lib/hub/raporty/settlement";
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
  period, ads: [ads()], manualSpend: false, seo: noSite, leads: { basis: "platform", cur: 20, prev: 16, daily: periodDays(period).map((day, i) => ({ day, leads: [3, 2, 5, 4, 3, 2, 1][i] })) },
  newClients: null, ...patch,
});
const write = (d: ReportData, recipients = [{ name: "Marta Wiśniewska" }]) => reportLetter({ data: d, clientName: "Fala", recipients, profile, assets: "/hub" });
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
    const f = leadFigures(data());
    expect(f.leads).toMatchObject({ value: "20", change: { up: true, text: "4", good: true } });
    // Дешевле лид = лучше, хотя стрелка вниз. Расход сам по себе ни хорош, ни плох.
    expect(f.price.change).toMatchObject({ up: false, good: true });
    expect(f.spend.change).toMatchObject({ up: true, good: false });
  });
  it("нет данных: ни одного нуля, причина написана", () => {
    const empty = data({ ads: [], leads: { basis: "platform", cur: null, prev: null, daily: [] } });
    expect(hasNumbers(empty)).toBe(false);
    expect(pdfSources(empty)).toEqual([]);
    const { notes, ...figures } = leadFigures(empty);
    expect(Object.values(figures).map((f) => f.value)).toEqual([null, null, null, null]);
    expect(notes).toHaveLength(1);
    const { text, html } = write(empty);
    expect(text.match(/brak danych/g)).toHaveLength(7);
    expect(text).not.toMatch(/: 0\b/);
    expect(html).not.toContain("Leady dzień po dniu".toUpperCase());
  });
  it("настоящий ноль остаётся нулём, а цена без лидов не выдумывается", () => {
    const f = leadFigures(data({ ads: [ads({ cur: { spend: 0, impressions: 0, clicks: 0, leads: 0 } })], leads: { basis: "platform", cur: 0, prev: null, daily: [] }, newClients: { cur: 0, prev: 2 } }));
    expect(f.leads.value).toBe("0");
    expect(f.spend.value).toMatch(/^0\s*zł$/);
    expect(f.newClients).toMatchObject({ value: "0", change: { up: false, good: false } });
    expect(f.price.value).toBe("–");
  });
  it("один источник не отдал данные: сумма без него, сравнения нет, сам не отправится", () => {
    const d = data({ ads: [ads(), ads({ key: "google", coverage: "none", problem: "error", detail: "x", cur: null, prev: null })] });
    expect(totals(d).spend!.prev).toEqual([]);
    expect(leadFigures(d).spend.change).toBeNull();
    expect(leadFigures(d).notes.join()).toContain("Google Ads");
    expect(gaps(d).map((s) => s.key)).toEqual(["google", "search_console"]);
    expect(isComplete(d)).toBe(false);
    expect(isComplete(data())).toBe(true);
    expect(isComplete(data({ manualSpend: true }))).toBe(false);
    expect(pdfSources(d)).toEqual(["meta"]);
  });
  it("злотые и евро не складываем, неполный расход на заявки CRM не делим", () => {
    const mixed = data({ ads: [ads(), ads({ key: "google", currency: "EUR" })] });
    expect(totals(mixed).spend!.cur).toHaveLength(2);
    expect(totals(mixed)).toMatchObject({ leadPrice: null, leadPriceProblem: "currencies" });
    expect(leadFigures(mixed).spend.change).toBeNull();
    const partial = data({ ads: [ads({ coverage: "partial", problem: "stale", until: "2026-12-17" })], leads: { basis: "crm", cur: 9, prev: null } });
    expect(totals(partial)).toMatchObject({ leadPrice: null, leadPriceProblem: "partial" });
    expect(leadFigures(partial).notes.join()).toContain("17 grudnia");
  });
  it("обычная задержка Google Search отправке не мешает, но в письме видна", () => {
    const seo = { ...noSite, coverage: "partial" as const, problem: "delay" as const, until: "2026-12-18", cur: { clicks: 40, impressions: 900, position: 7.2 } };
    expect(isComplete(data({ seo }))).toBe(true);
    expect(write(data({ seo })).text).toContain("18 grudnia");
  });
  it("место в Google: меньше число, стрелка вверх", () => {
    const seo = { ...noSite, coverage: "full" as const, problem: null, cur: { clicks: 40, impressions: 900, position: 7.2 }, prev: { clicks: 40, impressions: 950, position: 8.4 } };
    const { html } = write(data({ seo }));
    expect(html).toContain("▲&nbsp;1,2");
    expect(html).toContain("▼&nbsp;50");
  });
  it("деньги", () => {
    expect(money({ grosze: 740, currency: "PLN" }).replace(/\s/g, " ")).toBe("7,40 zł");
    expect(money({ grosze: 1_240_00, currency: "PLN" }).replace(/\s/g, " ")).toBe("1 240 zł");
  });
});

describe("Письмо и PDF", () => {
  it("один рапорт на все источники, чужой текст не становится разметкой", () => {
    const letter = reportLetter({ data: data(), clientName: "<b>Fala</b><script>x</script>", recipients: [{ name: "Marta Wiśniewska" }], profile, assets: "/hub" });
    expect(letter.subject).toBe("Raport tygodniowy, 14–20 grudnia");
    expect(letter.html).toMatch(/Cześć <span[^>]*>Marto<\/span>,/);
    expect(letter.html).toContain("/hub/mail/raport-tydzien.png");
    expect(letter.html).toContain("Najlepszy dzień: środa, 5 leadów.");
    expect(letter.html).not.toContain("<script>");
    expect(letter.html).not.toContain("<b>Fala");
    expect(letter.text).toContain("meta-ads.pdf");
    expect(letter.text).not.toContain("google-ads.pdf");
    expect(write(data(), [{ name: "Marta" }, { name: "Paweł" }]).text).not.toMatch(/Marto|Pawle/);
  });
  it("Gmail обрезает письма больше 102 КБ: месяц с графиком короче", () => {
    const month = { from: "2026-12-01", to: "2026-12-31" };
    const { html } = write(data({ period: month, leads: { basis: "platform", cur: 31, prev: null, daily: periodDays(month).map((day) => ({ day, leads: 1 })) } }));
    expect(html).toContain("raport-miesiac.png");
    expect(Buffer.byteLength(html)).toBeLessThan(60_000);
    // Все дни одинаковые: лучшего нет, не выдумываем.
    expect(html).not.toContain("Najlepszy dzień");
    expect(html.match(/background-color:#CFCFDC/g)).toHaveLength(31);
  });
  it("rozliczenie на том же шаблоне", () => {
    const pln = (grosze: number) => ({ grosze, currency: "PLN" });
    const base = { month: "2026-12", items: [{ title: "Kampania <Meta>", detail: "Grafiki", amount: pln(100_00) }], total: pln(100_00), recipient: "Marta Wiśniewska", profile, assets: "/hub" };
    const paid = settlementLetter({ ...base, paid: true, data: data() });
    expect(paid.subject).toBe("Rozliczenie, grudzień 2026");
    expect(paid.html).toContain("OPŁACONO");
    expect(paid.html).toContain("Kampania &lt;Meta&gt;");
    const due = settlementLetter({ ...base, paid: false, data: null }).html;
    expect(due).toContain("DO ZAPŁATY");
    expect(due).not.toContain("REKLAMA DAŁA");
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
