import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import { seedMailDemo } from "@/lib/hub/poczta/demo";
import { groupReports, sentReport } from "@/lib/hub/poczta/reports";
import { getFile, listReports } from "@/lib/hub/poczta/repository";
import { runReportAuto } from "@/lib/hub/raporty/auto";
import { collectReport } from "@/lib/hub/raporty/collect";
import { seedReportDemo } from "@/lib/hub/raporty/demo";
import { getReportView, listReportViews, setRecipient, setReportAuto } from "@/lib/hub/raporty/repository";
import { totals } from "@/lib/hub/raporty/report";
import { sendReport } from "@/lib/hub/raporty/send";

/** Сбор и отправка рапортов без сети: Resend подменён, лишний запрос наружу роняет тест. */
const NOW = new Date("2026-12-21T08:00:00Z"); // понедельник, 9:00 в Варшаве
const WEEK = { from: "2026-12-14", to: "2026-12-20" };
const ENV = { RESEND_API_KEY: "test" };
const STRANGER = "f7600000-0000-4000-8000-000000000001";

let pg: PGlite;
let db: Database;
let org: string;
let nikon: string;
const ids: Record<string, string> = {};
let calls: { key: string; body: { from: string; to: string[]; reply_to: string; subject: string; attachments: { filename: string }[] } }[];
let answers: (Response | Error)[];

const net: typeof fetch = async (_url, init) => {
  calls.push({ key: (init!.headers as Record<string, string>)["Idempotency-Key"], body: JSON.parse(String(init!.body)) });
  const answer = answers.shift() ?? new Response(JSON.stringify({ id: `re_${calls.length}_${Math.random()}` }));
  if (answer instanceof Error) throw answer;
  return answer;
};
const who = () => ({ userId: nikon, organizationId: org });
const view = async (name: string, period = WEEK) => (await getReportView(db, who(), ids[name], period))!;
const send = (name: string, period = WEEK) => sendReport(db, ENV, { organizationId: org, clientId: ids[name], period, senderId: nikon }, net);
const rows = async <T>(sql: string, params: unknown[] = []) => (await pg.query<T>(sql, params)).rows;
const live = (on: boolean) => pg.query("update hub.mail_boxes set provider = $1 where kind = 'system'", [on ? "none" : "demo"]);

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"] }) => ({ query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  await createLoginCode(db, "nikon@owoads.com", "123456");
  const login = await verifyLoginCode(db, "nikon@owoads.com", "123456");
  if (login.status !== "ok") throw new Error(login.status);
  nikon = login.userId;
  org = await hubOrganizationId(db);
  await db.transaction((tx) => seedMailDemo(tx, NOW));
  expect(await db.transaction((tx) => seedReportDemo(tx, NOW))).toBe(true);
  expect(await db.transaction((tx) => seedReportDemo(tx, NOW))).toBe(false);
  // Данные примера загружены «сейчас», в тестах сейчас = понедельник.
  await pg.query("update public.ad_accounts set last_synced_at = $1", [NOW.toISOString()]);
  for (const c of await rows<{ id: string; name: string }>("select id, name from hub.clients")) ids[c.name] = c.id;
});
beforeEach(() => {
  calls = [];
  answers = [];
});
afterAll(() => pg.close());

describe("Сбор цифр", () => {
  it("Meta без CRM: сумма точно из базы, заявки платформы, о новых клиентах честно «нет данных»", async () => {
    const { data } = await view("Barowo");
    const [sum] = await rows<{ spend: number; leads: number }>(
      `select sum(s.spend_grosze)::int as spend, sum(s.platform_leads)::int as leads from public.ad_spend s join hub.client_sources x on x.ad_account_id = s.ad_account_id
        where x.client_id = $1 and s.date between '2026-12-14' and '2026-12-20'`, [ids.Barowo]);
    expect(data.ads).toHaveLength(1);
    expect(data.ads[0]).toMatchObject({ key: "meta", coverage: "full", cur: { spend: sum.spend, leads: sum.leads } });
    expect(data.ads[0].daily).toHaveLength(7);
    expect(data.leads).toMatchObject({ basis: "platform", cur: sum.leads });
    expect(data.newClients).toBeNull();
    // Поиск Google запаздывает на 2–3 дня: это не ошибка, но день указан.
    expect(data.seo).toMatchObject({ coverage: "partial", problem: "delay", until: "2026-12-18", prev: null });
  });

  it("клиент с CRM: Google и Meta вместе, заявки и клиенты из CRM", async () => {
    const { data } = await view("Agent w Kapeluszu");
    expect(data.ads.map((a) => a.key)).toEqual(["meta", "google"]);
    expect(data.leads).toMatchObject({ basis: "crm", cur: 7, prev: 7 });
    expect(data.newClients!.cur).toBeGreaterThanOrEqual(0);
    // По дням посчитано то же, что показывает отчёт рекламы в CRM клиента.
    const [crm] = await rows<{ n: number }>("select (public.ads_report(crm_organization_id, '2026-12-14', '2026-12-21')->>'crm_leads')::int as n from hub.clients where id = $1", [ids["Agent w Kapeluszu"]]);
    expect(data.leads.daily).toHaveLength(7);
    expect(data.leads.daily!.reduce((n, d) => n + d.leads, 0)).toBe(crm.n);
    const spend = data.ads.reduce((n, a) => n + a.cur!.spend, 0);
    expect(totals(data).leadPrice!.cur).toEqual({ currency: "PLN", grosze: Math.round(spend / 7) });
  });

  it("загрузка упала: только дни, которые точно есть, без сравнения", async () => {
    const { data } = await view("Studio Fala");
    expect(data.ads[0]).toMatchObject({ coverage: "partial", problem: "error", until: "2026-12-17", detail: "Token wygasł (kod 190)" });
    expect(data.ads[0].daily).toHaveLength(4);
    expect(totals(data).spend!.prev).toEqual([]);
    expect(data.leads.prev).toBeNull();
    // Следующая неделя целиком без данных: null, а не ноль.
    const next = await collectReport(db, org, ids["Studio Fala"], { from: "2026-12-21", to: "2026-12-27" });
    expect(next!.ads[0]).toMatchObject({ coverage: "none", cur: null, daily: [] });
    expect(next!.leads.cur).toBeNull();
  });

  it("источник ответил, что рекламы не было: это честный ноль", async () => {
    const [{ id }] = await rows<{ id: string }>("select ad_account_id as id from hub.client_sources where client_id = $1 and platform = 'meta'", [ids.Barowo]);
    await pg.query("begin");
    await pg.query("delete from public.ad_spend where ad_account_id = $1 and date between '2026-12-14' and '2026-12-20'", [id]);
    const { data } = await view("Barowo").finally(() => pg.query("rollback"));
    expect(data.ads[0]).toMatchObject({ coverage: "full", cur: { spend: 0, leads: 0 } });
    expect(totals(data)).toMatchObject({ leadPrice: null, leadPriceProblem: "noLeads" });
  });

  it("ничего не подключено, только сайт, чужая фирма", async () => {
    expect((await view("Moto Serwis Rumia")).data).toMatchObject({ ads: [], seo: { problem: "notConnected", cur: null }, leads: { cur: null }, newClients: null });
    expect((await view("Kwiaciarnia Lila")).data).toMatchObject({ ads: [], seo: { cur: { clicks: expect.any(Number) } } });
    expect(await getReportView(db, { organizationId: STRANGER }, ids.Barowo, WEEK)).toBeNull();
    expect(await listReportViews(db, who(), WEEK)).toHaveLength(5);
  });
});

describe("Доступ", () => {
  it("посторонний рапортов не видит, партнёр читает, но мимо сервера не пишет", async () => {
    await createUser(pg, STRANGER);
    await pg.query("insert into hub.reports (organization_id, client_id, period_from, period_to) values ($1, $2, '2026-11-30', '2026-12-06')", [org, ids.Barowo]);
    expect(await pgAsUser(pg, STRANGER, () => rows("select id from hub.reports"))).toHaveLength(0);
    expect(await pgAsUser(pg, nikon, () => rows("select id from hub.reports"))).toHaveLength(1);
    await expect(pgAsUser(pg, nikon, () => rows("update hub.reports set status = 'sent'"))).rejects.toThrow();
    const [{ id }] = await rows<{ id: string }>("select id from hub.client_contacts where client_id = $1", [ids["Kwiaciarnia Lila"]]);
    expect(await setRecipient(db, { userId: STRANGER, organizationId: org }, ids["Kwiaciarnia Lila"], id, true)).toBe(false);
    expect(await setReportAuto(db, { userId: STRANGER, organizationId: org }, ids.Barowo, true)).toBe(false);
  });
});

describe("Отправка", () => {
  it("примерные данные: статус меняется, наружу ничего не идёт", async () => {
    const before = { from: "2026-12-07", to: "2026-12-13" };
    expect(await send("Barowo", before)).toEqual({ ok: true, demo: true });
    expect(calls).toHaveLength(0);
    expect((await view("Barowo", before)).status).toBe("sent");
  });

  it("без получателя, без данных и без ключа письмо не уходит", async () => {
    await live(true);
    expect(await send("Kwiaciarnia Lila")).toEqual({ ok: false, error: "recipients" });
    await pg.query("update hub.client_contacts set gets_reports = true where client_id = $1", [ids["Moto Serwis Rumia"]]);
    expect(await send("Moto Serwis Rumia")).toEqual({ ok: false, error: "empty" });
    expect(await sendReport(db, {}, { organizationId: org, clientId: ids.Barowo, period: WEEK, senderId: nikon }, net)).toEqual({ ok: false, error: "not_configured" });
    expect((await view("Moto Serwis Rumia")).status).toBe("draft");
    expect(calls).toHaveLength(0);
  });

  it("отказ Resend возвращает черновик, обрыв связи не повторяется сам", async () => {
    answers = [new Response("{}", { status: 422 })];
    expect(await send("Barowo")).toEqual({ ok: false, error: "rejected" });
    expect((await view("Barowo")).status).toBe("draft");
    answers = [new Error("reset"), new Error("reset")];
    expect(await send("Barowo")).toEqual({ ok: false, error: "unknown" });
    // Обе попытки с одним ключом: Resend по нему не отправит второе письмо.
    expect(calls[1].key).toBe(calls[2].key);
    expect(calls[0].key).not.toBe(calls[1].key);
    expect((await view("Barowo")).status).toBe("unknown");
  });

  it("двойное нажатие: одно письмо, PDF по источникам, рапорт в таймлайне и цифры заморожены", async () => {
    const results = await Promise.all([send("Barowo"), send("Barowo")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ from: "OWO Ads <raporty@owocrm.com>", to: ["marta@barowo.example"], reply_to: "nikon@owoads.com", subject: "Raport tygodniowy, 14–20 grudnia" });
    expect(calls[0].body.attachments.map((a) => a.filename)).toEqual(["meta-ads.pdf", "google-search.pdf"]);
    const v = await view("Barowo");
    expect(v).toMatchObject({ status: "sent", sentBy: nikon, bounced: false });
    expect(sentReport(groupReports(await listReports(db, nikon, org), "2026-12-21"), ids.Barowo, WEEK)?.threadId).toBe(v.threadId);
    const [file] = await rows<{ id: string }>("select f.id from hub.mail_files f join hub.mail_messages m on m.id = f.message_id where m.thread_id = $1 and f.name = 'meta-ads.pdf'", [v.threadId]);
    expect(Buffer.from((await getFile(db, nikon, org, file.id))!.content).subarray(0, 5).toString()).toBe("%PDF-");

    await pg.query("update public.ad_spend set spend_grosze = 1 where organization_id = $1", [org]);
    expect((await view("Barowo")).data).toEqual(v.data);
    expect(await send("Barowo")).toEqual({ ok: false, error: "gone" });
  });

  it("не дошёл: можно отправить ещё раз", async () => {
    await pg.query("update hub.mail_messages set status = 'bounced' where thread_id = $1", [(await view("Barowo")).threadId]);
    expect((await view("Barowo")).bounced).toBe(true);
    expect(await send("Barowo")).toMatchObject({ ok: true });
    expect(await view("Barowo")).toMatchObject({ status: "sent", bounced: false });
  });
});

describe("Автоматическая рассылка", () => {
  const run = (at = NOW) => runReportAuto(db, ENV, at, net);
  const week = { from: "2026-12-21", to: "2026-12-27" };
  const monday = new Date("2026-12-28T08:00:00Z");
  const names = ["Agent w Kapeluszu", "Studio Fala"];

  it("по умолчанию выключена у всех", async () => {
    expect(await rows("select 1 from hub.clients where report_auto_by is not null")).toHaveLength(0);
    expect(await run()).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it("уходит только полный рапорт и только тому, у кого включена", async () => {
    for (const n of names) expect(await setReportAuto(db, who(), ids[n], true, new Date("2026-12-22T10:00:00Z"))).toBe(true);
    // Включили во вторник: рапорт за прошлую неделю сам не уходит.
    expect(await run(new Date("2026-12-22T10:05:00Z"))).toBe(0);
    expect(calls).toHaveLength(0);
    await pg.query("update public.ad_accounts set last_synced_at = $1", [monday.toISOString()]);
    await pg.query("update public.seo_daily set date = date + 7 where organization_id <> $1 and date > '2026-12-18'::date - 7", [org]);
    // Раньше 8:00 и после среды молчим.
    expect(await run(new Date("2026-12-28T06:30:00Z"))).toBe(0);
    expect(await run(new Date("2026-12-31T08:00:00Z"))).toBe(0);
    expect(calls).toHaveLength(0);
    expect(await run(monday)).toBe(1);
    expect(calls.map((c) => c.body.to)).toEqual([["adam@agent.example"]]);
    expect(await view("Studio Fala", week)).toMatchObject({ status: "draft", autoProblem: "data" });
    // Второй проход: отправленный не повторяется, неполный ждёт час.
    expect(await run(monday)).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it("рапорт за эту неделю уже ушёл не отсюда: второй не отправляем", async () => {
    // В примерных письмах Adam уже получил рапорт за 14–20 декабря.
    expect((await view("Agent w Kapeluszu")).status).toBe("draft");
    await pg.query("update hub.clients set report_auto_from = '2026-12-21' where report_auto_by is not null");
    expect(await run()).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it("после сомнительной отправки сама не повторяет", async () => {
    await pg.query("update hub.reports set status = 'unknown' where client_id = $1 and period_from = $2", [ids["Studio Fala"], week.from]);
    await pg.query("update public.ad_accounts set last_error = null");
    expect(await run(new Date("2026-12-29T09:00:00Z"))).toBe(0);
    expect(calls).toHaveLength(0);
  });
});
