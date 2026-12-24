import { asService, asUser, one, type Database } from "../../db/core.ts";
import type { Who } from "../clients-repository.ts";
import type { Period } from "../poczta/reports.ts";
import { addDays } from "../calendar.ts";
import { warsawDay } from "../poczta/time.ts";
import { collectReport } from "./collect.ts";
import { lastPeriod, type AutoProblem, type ReportData, type ReportRecipient, type ReportStatus } from "./report.ts";

/** Рапорты Hub (только сервер). Вызывающий обязан сначала пройти requireHub(). */
export type ReportView = {
  client: { id: string; name: string; /** Кто включил автоматическую рассылку: он подписывает рапорт. null = выключена. */ autoBy: string | null };
  recipients: ReportRecipient[];
  status: ReportStatus;
  /** Отправлен, но не дошёл: можно исправить адрес и отправить ещё раз. */
  bounced: boolean;
  note: string;
  organicReach: number | null;
  newClients: number | null;
  sentAt: string | null;
  sentBy: string | null;
  threadId: string | null;
  autoProblem: AutoProblem;
  /** Отправленный рапорт показывает цифры, которые ушли клиенту, а не сегодняшние. */
  data: ReportData;
};

const VIEW = `
  select c.id as "clientId", c.name, c.report_auto_by as "autoBy",
         coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'email', p.email, 'on', p.gets_reports) order by p.created_at, p.id)
                     from hub.client_contacts p
                    where p.organization_id = c.organization_id and p.client_id = c.id and p.email <> ''), '[]') as recipients,
         -- Процесс остановился посреди отправки: неизвестно, ушло ли письмо.
         case when r.status = 'sending' and r.sending_at < now() - interval '10 minutes' then 'unknown' else coalesce(r.status, 'draft') end as status,
         coalesce((select m.status = 'bounced' from hub.mail_messages m
                    where m.organization_id = r.organization_id and m.thread_id = r.thread_id order by m.sent_at desc limit 1), false) as bounced,
         coalesce(r.note, '') as note, r.organic_reach as "organicReach", r.new_clients as "newClients", r.sent_at as "sentAt", r.sent_by as "sentBy",
         r.thread_id as "threadId", coalesce(r.auto_problem, '') as "autoProblem", r.data
    from hub.clients c
    left join hub.reports r on r.organization_id = c.organization_id and r.client_id = c.id and r.period_from = $2 and r.period_to = $3
   where c.organization_id = $1`;
type Row = Omit<ReportView, "client" | "data"> & { clientId: string; name: string; autoBy: string | null; data: ReportData | null };

async function view(db: Database, organizationId: string, period: Period, row: Row): Promise<ReportView | null> {
  const { clientId, name, autoBy, data: frozen, ...rest } = row;
  const data = rest.status === "sent" && frozen ? frozen : await collectReport(db, organizationId, clientId, period);
  return data && { client: { id: clientId, name, autoBy }, ...rest, data };
}

export async function getReportView(db: Database, { organizationId }: Pick<Who, "organizationId">, clientId: string, period: Period) {
  const row = await one<Row>(db, `${VIEW} and c.id = $4`, [organizationId, period.from, period.to, clientId]);
  return row && view(db, organizationId, period, row);
}

/** Все клиенты не из архива и их рапорт за период. */
export async function listReportViews(db: Database, { organizationId }: Pick<Who, "organizationId">, period: Period) {
  const { rows } = await db.query<Row>(`${VIEW} and c.archived_at is null order by lower(c.name), c.id`, [organizationId, period.from, period.to]);
  const views: ReportView[] = [];
  // По очереди: клиентов немного, а пул соединений общий со всей CRM.
  for (const row of rows) {
    const v = await view(db, organizationId, period, row);
    if (v) views.push(v);
  }
  return views;
}

export type ReportFields = { note: string; organicReach: number | null; newClients: number | null };

/** false: рапорт уже отправлен или отправляется. */
export function saveReportFields(db: Database, { organizationId }: Who, clientId: string, period: Period, f: ReportFields) {
  return asService(db, async (tx) =>
    Boolean(await one(
      tx,
      `insert into hub.reports as r (organization_id, client_id, period_from, period_to, note, organic_reach, new_clients)
       select c.organization_id, c.id, $3, $4, $5, $6, $7 from hub.clients c where c.organization_id = $1 and c.id = $2
       on conflict (organization_id, client_id, period_from, period_to) do update
         set note = excluded.note, organic_reach = excluded.organic_reach, new_clients = excluded.new_clients
         where r.status in ('draft', 'unknown')
       returning id`,
      [organizationId, clientId, period.from, period.to, f.note, f.organicReach, f.newClients],
    )),
  );
}

export const setRecipient = (db: Database, { userId, organizationId }: Who, clientId: string, contactId: string, on: boolean) =>
  asUser(db, userId, async (tx) =>
    Boolean(await one(tx, "update hub.client_contacts set gets_reports = $4 where organization_id = $1 and client_id = $2 and id = $3 returning id", [organizationId, clientId, contactId, on])),
  );

/** Включённая рассылка начинается со следующего понедельника, а не сразу: так написано в окне подтверждения. */
export const setReportAuto = (db: Database, { userId, organizationId }: Who, clientId: string, on: boolean, now = new Date()) =>
  asUser(db, userId, async (tx) =>
    Boolean(await one(tx, "update hub.clients set report_auto_by = $3, report_auto_from = $4 where organization_id = $1 and id = $2 returning id", [organizationId, clientId, on ? userId : null, on ? addDays(lastPeriod("week", warsawDay(now)).to, 8) : null])),
  );
