import type { Database } from "../../db/core.ts";
import { groupReports, sentReport, type ReportClient } from "../poczta/reports.ts";
import { listReports } from "../poczta/repository.ts";
import { warsawDay } from "../poczta/time.ts";
import type { Env, Fetch } from "../poczta/zoho.ts";
import { isComplete, lastPeriod, type AutoProblem } from "./report.ts";
import { getReportView } from "./repository.ts";
import { sendReport } from "./send.ts";

/**
 * Недельные рапорты без нажатия: понедельник с 8:00 по Варшаве, только клиентам, у которых партнёр включил это сам.
 * Если источник не отдал данные, письмо не уходит: рапорт ждёт человека, причина видна на странице. Проверяем раз в час до среды.
 */
export async function runReportAuto(db: Database, env: Env, now = new Date(), request: Fetch = fetch) {
  const today = warsawDay(now);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" }).format(now));
  if (weekday < 1 || weekday > 3 || (weekday === 1 && hour < 8)) return 0;
  const period = lastPeriod("week", today);
  const { rows } = await db.query<{ id: string; organizationId: string; autoBy: string }>(
    `select c.id, c.organization_id as "organizationId", c.report_auto_by as "autoBy" from hub.clients c
       left join hub.reports r on r.organization_id = c.organization_id and r.client_id = c.id and r.period_from = $1 and r.period_to = $2
      where c.report_auto_by is not null and c.report_auto_from <= $4 and c.archived_at is null
        and (r.id is null or (r.status = 'draft' and (r.auto_checked_at is null or r.auto_checked_at < $3::timestamptz - interval '1 hour')))
      order by c.id`,
    [period.from, period.to, now.toISOString(), today],
  );
  // Рапорт за эту неделю мог уйти не из Hub: второй раз сам не отправляем.
  const timelines = new Map<string, ReportClient[]>();
  let sent = 0;
  for (const c of rows) {
    if (!timelines.has(c.organizationId)) timelines.set(c.organizationId, groupReports(await listReports(db, c.autoBy, c.organizationId), today));
    if (sentReport(timelines.get(c.organizationId)!, c.id, period)) continue;
    const view = await getReportView(db, c, c.id, period);
    if (!view) continue;
    let problem: AutoProblem = !view.recipients.some((r) => r.on) ? "recipients" : !isComplete(view.data) ? "data" : "";
    if (!problem) {
      const result = await sendReport(db, env, { organizationId: c.organizationId, clientId: c.id, period, senderId: c.autoBy }, request);
      if (result.ok) {
        sent++;
        continue;
      }
      problem = "send";
    }
    await db.query(
      `insert into hub.reports as r (organization_id, client_id, period_from, period_to, auto_problem, auto_checked_at) values ($1, $2, $3, $4, $5, $6)
       on conflict (organization_id, client_id, period_from, period_to) do update set auto_problem = excluded.auto_problem, auto_checked_at = excluded.auto_checked_at
         where r.status in ('draft', 'unknown')`,
      [c.organizationId, c.id, period.from, period.to, problem, now.toISOString()],
    );
  }
  return sent;
}
