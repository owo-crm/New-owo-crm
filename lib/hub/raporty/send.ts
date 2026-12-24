import { asService, one, type Database, type Queryable } from "../../db/core.ts";
import type { HubProfile } from "../profile.ts";
import type { Period } from "../poczta/reports.ts";
import { parseAddresses } from "../poczta/incoming.ts";
import type { Env, Fetch } from "../poczta/zoho.ts";
import { reportLetter } from "./letter.ts";
import { reportPdf } from "./pdf.ts";
import { hasNumbers, PDF_NAMES, pdfSources, type ReportData } from "./report.ts";
import { getReportView, type ReportView } from "./repository.ts";

/**
 * Отправка рапорта клиенту через Resend. Уходит, только если партнёр нажал «Wyślij» и подтвердил
 * или сам включил у клиента автоматическую рассылку (auto.ts).
 * Одно нажатие, не больше одного письма: Idempotency-Key, а при обрыве связи статус «unknown» без повтора.
 */
export type SendReportError = "gone" | "recipients" | "empty" | "not_configured" | "auth" | "rejected" | "failed" | "unknown";
export type SendReportResult = { ok: true; demo: boolean } | { ok: false; error: SendReportError };

const ASSETS = "https://owocrm.com/hub";
/** Домен owocrm.com подтверждён в Resend, owoads.com нет: адрес можно сменить переменной, когда его добавят. */
export const reportsFrom = (env: Env) => env.HUB_REPORTS_FROM || "OWO Ads <raporty@owocrm.com>";

type Input = { organizationId: string; clientId: string; period: Period; senderId: string };

export async function sendReport(db: Database, env: Env, input: Input, request: Fetch = fetch): Promise<SendReportResult> {
  const fail = (error: SendReportError) => ({ ok: false as const, error });
  const { organizationId, clientId, period, senderId } = input;
  const view = await getReportView(db, input, clientId, period);
  if (!view) return fail("gone");
  const to = view.recipients.filter((r) => r.on);
  if (!to.length) return fail("recipients");
  const profile = await one<Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">>(
    db,
    `select email, first_name as "firstName", last_name as "lastName", title, phone from hub.profiles where organization_id = $1 and user_id = $2`,
    [organizationId, senderId],
  );
  const box = await one<{ id: string; provider: string }>(db, "select id, provider from hub.mail_boxes where organization_id = $1 and kind = 'system' order by position limit 1", [organizationId]);
  if (!profile || !box) return fail("gone");
  const demo = box.provider === "demo";
  if (!demo && !env.RESEND_API_KEY) return fail("not_configured");

  const claimed = await claim(db, input);
  if (!claimed) return fail("gone");
  let handed = false;
  try {
    const { data } = claimed;
    if (!hasNumbers(data)) {
      await release(db, claimed.id, "draft");
      return fail("empty");
    }
    const letter = reportLetter({ data, clientName: view.client.name, note: claimed.note, recipients: to, profile, assets: ASSETS });
    const files = await Promise.all(pdfSources(data).map(async (s) => ({ name: PDF_NAMES[s], content: await reportPdf(data, s, view.client.name) })));
    const from = parseAddresses(reportsFrom(env))[0];
    let externalId: string | null = null;
    if (!demo) {
      handed = true;
      const outcome = await post(env, request, `hub-report-${claimed.id}-${claimed.attempt}`, {
        from: reportsFrom(env), to: to.map((r) => r.email), reply_to: profile.email, subject: letter.subject, html: letter.html, text: letter.text,
        attachments: files.map((f) => ({ filename: f.name, content: Buffer.from(f.content).toString("base64") })),
      });
      if ("error" in outcome) {
        await release(db, claimed.id, outcome.error === "unknown" ? "unknown" : "draft");
        return fail(outcome.error);
      }
      externalId = `resend:${outcome.id}`;
    }
    await asService(db, async (tx) => {
      const threadId = await store(tx, { organizationId, clientId, boxId: box.id, externalId, senderId, from: { name: from?.name ?? "", email: from?.email ?? "" }, to, letter, files });
      await tx.query(
        `update hub.reports set status = 'sent', sent_at = now(), sent_by = $2, thread_id = $3, data = $4::jsonb, sending_at = null, auto_problem = '' where id = $1`,
        [claimed.id, senderId, threadId, JSON.stringify(data)],
      );
    });
    return { ok: true, demo };
  } catch (error) {
    console.error("[hub-raporty] wysyłka", (error as Error).message);
    // Письмо уже отдано Resend, сбоит только запись в базу: повторять нельзя.
    await release(db, claimed.id, handed ? "unknown" : "draft").catch(() => {});
    return fail(handed ? "unknown" : "failed");
  }
}

type Claimed = { id: string; attempt: number; note: string; data: ReportData };

/** Берёт рапорт в работу. Второе нажатие и фоновая рассылка его уже не возьмут. */
async function claim(db: Database, { organizationId, clientId, period }: Input): Promise<Claimed | null> {
  const row = await one<Omit<Claimed, "data">>(
    db,
    `insert into hub.reports as r (organization_id, client_id, period_from, period_to, status, sending_at, attempt)
     values ($1, $2, $3, $4, 'sending', now(), 1)
     on conflict (organization_id, client_id, period_from, period_to) do update
       set status = 'sending', sending_at = now(), attempt = r.attempt + 1, sent_at = null
       where r.status in ('draft', 'unknown')
          or (r.status = 'sending' and r.sending_at < now() - interval '10 minutes')
          or (r.status = 'sent' and (select m.status from hub.mail_messages m where m.organization_id = r.organization_id and m.thread_id = r.thread_id
                                      order by m.sent_at desc limit 1) = 'bounced')
     returning id, attempt, note`,
    [organizationId, clientId, period.from, period.to],
  );
  if (!row) return null;
  // Цифры читаем после захвата: в письмо и в базу попадёт одно и то же.
  const fresh = await getReportView(db, { organizationId }, clientId, period);
  return fresh && { ...row, data: fresh.data };
}

const release = (db: Database, id: string, status: "draft" | "unknown") =>
  db.query("update hub.reports set status = $2, sending_at = null where id = $1 and status = 'sending'", [id, status]);

/** Обрыв или 5xx: одна повторная попытка с тем же ключом. Resend по нему не отправит письмо второй раз. */
async function post(env: Env, request: Fetch, key: string, body: unknown): Promise<{ id: string } | { error: SendReportError }> {
  const base = (env.RESEND_API_URL || "https://api.resend.com").replace(/\/$/, "");
  const payload = JSON.stringify(body);
  for (let i = 0; i < 2; i++) {
    try {
      const response = await request(`${base}/emails`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
        body: payload, signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) {
        const { id } = (await response.json()) as { id?: string };
        return id ? { id } : { error: "unknown" };
      }
      console.error("[hub-raporty] resend", response.status);
      if (response.status === 401 || response.status === 403) return { error: "auth" };
      if (response.status === 429) return { error: "failed" };
      // 409: первая попытка с этим ключом ещё обрабатывается, чем кончится, неизвестно.
      if (response.status < 500 && response.status !== 409) return { error: "rejected" };
    } catch (error) {
      console.error("[hub-raporty] resend", (error as Error).message);
    }
  }
  return { error: "unknown" };
}

/** Рапорт сразу виден в «Raporty». Открытия и отказы потом дописывает журнал Resend: он узнаёт письмо по external_id. */
async function store(
  tx: Queryable,
  m: {
    organizationId: string; clientId: string; boxId: string; externalId: string | null; senderId: string; from: { name: string; email: string };
    to: ReportView["recipients"]; letter: ReturnType<typeof reportLetter>; files: { name: string; content: Uint8Array }[];
  },
) {
  // Журнал Resend мог успеть загрузить это письмо раньше нас.
  const known = m.externalId
    ? await one<{ id: string; threadId: string }>(tx, `select id, thread_id as "threadId" from hub.mail_messages where organization_id = $1 and external_id = $2`, [m.organizationId, m.externalId])
    : null;
  let { id, threadId } = known ?? { id: "", threadId: "" };
  if (known) {
    await tx.query("update hub.mail_threads set client_id = $3, category = 'report' where organization_id = $1 and id = $2", [m.organizationId, threadId, m.clientId]);
    await tx.query("update hub.mail_messages set body_html = $3, body_text = $4, author_id = $5 where organization_id = $1 and id = $2", [m.organizationId, id, m.letter.bodyHtml, m.letter.text, m.senderId]);
  } else {
    threadId = (await one<{ id: string }>(
      tx,
      "insert into hub.mail_threads (organization_id, box_id, client_id, subject, category) values ($1, $2, $3, $4, 'report') returning id",
      [m.organizationId, m.boxId, m.clientId, m.letter.subject],
    ))!.id;
    id = (await one<{ id: string }>(
      tx,
      `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_name, from_email, recipients, subject, body_html, body_text, author_id, track, sent_at, external_id)
       values ($1, $2, 'out', 'sent', $3, $4, $5::jsonb, $6, $7, $8, $9, false, now(), $10) returning id`,
      [m.organizationId, threadId, m.from.name, m.from.email, JSON.stringify(m.to.map(({ name, email }) => ({ name, email }))), m.letter.subject, m.letter.bodyHtml, m.letter.text, m.senderId, m.externalId],
    ))!.id;
    await tx.query("insert into hub.mail_events (organization_id, message_id, type) values ($1, $2, 'sent')", [m.organizationId, id]);
  }
  for (const f of m.files) {
    await tx.query(
      "insert into hub.mail_files (organization_id, message_id, name, mime, size, content, uploaded_by) values ($1, $2, $3, 'application/pdf', $4, $5, $6)",
      [m.organizationId, id, f.name, f.content.byteLength, f.content, m.senderId],
    );
  }
  return threadId;
}
