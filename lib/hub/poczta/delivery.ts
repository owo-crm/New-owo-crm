import { asService, one, type Database } from "../../db/core.ts";
import { t } from "../../i18n.ts";
import type { HubProfile } from "../profile.ts";
import { apiFor, connectionOfBox } from "./connection.ts";
import { FILE_SRC } from "./html.ts";
import { letterHtml } from "./letter.ts";
import type { Person, SendError } from "./types.ts";
import { ZohoError, type Env, type Fetch, type Letter, type ZohoApi } from "./zoho.ts";

/**
 * Настоящая отправка через Zoho. Письмо уходит, только если партнёр нажал «Wyślij» или сам выбрал время.
 * Правило: одно нажатие, не больше одного письма. Если ответа Zoho нет, письмо не повторяется,
 * а возвращается автору с пометкой «проверь в отправленных».
 */
const ASSETS = "https://owocrm.com/hub";
const MAX_ATTEMPTS = 5;

type Row = {
  organizationId: string; threadId: string; fromEmail: string; recipients: Person[]; subject: string; bodyHtml: string;
  authorId: string | null; kind: string;
};
type FileRow = { id: string; name: string; content: Uint8Array; inline: boolean };

/** Письмо уже взято в работу (sending_at стоит). Возвращает, чем кончилось. */
export async function deliver(db: Database, env: Env, id: string, request: Fetch = fetch): Promise<"sent" | SendError> {
  let sending = false;
  try {
    const m = await one<Row>(
      db,
      `select m.organization_id as "organizationId", m.thread_id as "threadId", m.from_email as "fromEmail", m.recipients, m.subject,
              m.body_html as "bodyHtml", m.author_id as "authorId", b.kind
         from hub.mail_messages m join hub.mail_boxes b on b.organization_id = m.organization_id and b.address = m.from_email
        where m.id = $1 and m.status = 'scheduled' and m.sending_at is not null`,
      [id],
    );
    if (!m) return "failed";
    const connection = await connectionOfBox(db, m.organizationId, m.fromEmail, m.authorId);
    if (!connection) throw new ZohoError("auth", "disconnected");
    const api = apiFor(db, env, connection, request);
    const { rows: files } = await db.query<FileRow>(
      "select id, name, content, inline from hub.mail_files where organization_id = $1 and message_id = $2 order by created_at, id",
      [m.organizationId, id],
    );
    const letter = await prepare(api, connection.accountId, m, files, await signer(db, m));
    // Документация обещает вложения только в обычной отправке, поэтому письмо с файлами уходит не как «reply».
    const replyTo = letter.attachments ? undefined : await lastInbound(db, m, connection.accountId);
    sending = true;
    const { messageId } = await api.send(connection.accountId, letter, replyTo);
    await markSent(db, m.organizationId, id, messageId && `${connection.accountId}:${messageId}`);
    return "sent";
  } catch (error) {
    const kind = error instanceof ZohoError ? error.kind : null;
    console.error("[hub-mail] wysyłka", (error as Error).message);
    // После отправки сбоит только запись в базу: письмо уже ушло, повторять нельзя.
    if (sending && (kind === null || kind === "unknown")) return giveBack(db, id, "unknown");
    return giveBack(db, id, kind === "auth" || kind === "rejected" ? kind : "failed");
  }
}

/** Подпись: у личного ящика владелец, у общего тот, кто написал. */
async function signer(db: Database, m: Row) {
  const profile = await one<Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">>(
    db,
    `select email, first_name as "firstName", last_name as "lastName", title, phone from hub.profiles
      where organization_id = $1 and case when $2 = 'personal' then email = $3 else user_id = $4 end`,
    [m.organizationId, m.kind, m.fromEmail, m.authorId],
  );
  return profile ?? { email: m.fromEmail, firstName: "", lastName: "", title: "", phone: "" };
}

async function prepare(
  api: ZohoApi, account: string, m: Row, files: FileRow[],
  profile: Pick<HubProfile, "email" | "firstName" | "lastName" | "title" | "phone">,
): Promise<Letter> {
  let content = letterHtml({
    bodyHtml: m.bodyHtml, profile, assets: ASSETS,
    labels: { phone: t("hub.signature.phone"), title: t("hub.signature.title"), cities: t("hub.signature.cities") },
  });
  const attachments: NonNullable<Letter["attachments"]> = [];
  for (const file of files) {
    const { url, ...stored } = await api.upload(account, { name: file.name, content: file.content, inline: file.inline });
    if (!file.inline) attachments.push(stored);
    else if (url) content = content.replaceAll(`src="/poczta/plik/${file.id}"`, `src="${url.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`);
  }
  // Картинка со ссылкой на Hub у клиента не откроется: лучше не отправить, чем отправить сломанное.
  if ([...content.matchAll(/ src="([^"]+)"/g)].some((x) => FILE_SRC.test(x[1]))) throw new ZohoError("rejected", "inline_image");
  return {
    fromAddress: m.fromEmail, toAddress: m.recipients.map((r) => r.email).join(","), subject: m.subject, content,
    ...(attachments.length > 0 && { attachments }),
  };
}

async function lastInbound(db: Database, m: Row, account: string) {
  const row = await one<{ id: string }>(
    db,
    // Письмо группы лежит у каждого участника под своим номером: берём номер из ящика, через который отвечаем.
    `select coalesce(c.external_id, m.external_id) as id from hub.mail_messages m
       left join hub.mail_copies c on c.organization_id = m.organization_id and c.message_id = m.id and c.external_id like $3
      where m.organization_id = $1 and m.thread_id = $2 and m.direction = 'in' and (m.external_id like $3 or c.external_id is not null)
      order by m.sent_at desc limit 1`,
    [m.organizationId, m.threadId, `${account}:%`],
  );
  return row?.id.split(":")[1];
}

const markSent = (db: Database, organizationId: string, id: string, externalId: string | null) =>
  asService(db, async (tx) => {
    // Синхронизация могла увидеть письмо в «Sent» раньше нас: тогда статус уже стоит.
    const row = await one(
      tx,
      `update hub.mail_messages set status = 'sent', sent_at = now(), scheduled_at = null, send_error = '',
              external_id = coalesce(external_id, $3)
        where organization_id = $1 and id = $2 and status = 'scheduled' returning id`,
      [organizationId, id, externalId],
    );
    if (row) await tx.query("insert into hub.mail_events (organization_id, message_id, type) values ($1, $2, 'sent')", [organizationId, id]);
  });

async function giveBack(db: Database, id: string, error: SendError): Promise<"sent" | SendError> {
  const row = await one(
    db,
    // sending_at остаётся у «unknown»: по нему синхронизация узнает письмо, если оно всё-таки ушло.
    `update hub.mail_messages set status = 'draft', scheduled_at = null, send_error = $2,
            sending_at = case when $2 = 'unknown' then sending_at end
      where id = $1 and status = 'scheduled' returning id`,
    [id, error],
  );
  return row ? error : "sent";
}

/** Отложенные письма, которым пора. Временная ошибка до отправки повторяется, но не больше пяти раз. */
export async function runMailQueue(db: Database, env: Env, request: Fetch = fetch) {
  // Процесс остановился посреди отправки: неизвестно, ушло ли письмо.
  await db.query(
    `update hub.mail_messages set status = 'draft', scheduled_at = null, send_error = 'unknown'
      where status = 'scheduled' and sending_at < now() - interval '10 minutes'`,
  );
  for (let i = 0; i < 20; i++) {
    const due = await one<{ id: string; at: string; attempts: number }>(
      db,
      `update hub.mail_messages x set sending_at = now(), send_attempts = send_attempts + 1
         from (select m.id, m.scheduled_at as at from hub.mail_messages m
                 join hub.mail_boxes b on b.organization_id = m.organization_id and b.address = m.from_email and b.provider in ('zoho', 'group')
                where m.status = 'scheduled' and m.sending_at is null
                  and m.scheduled_at + make_interval(mins => m.send_attempts) <= now()
                order by m.scheduled_at limit 1 for update of m skip locked) due
        where x.id = due.id returning x.id, due.at, x.send_attempts as attempts`,
    );
    if (!due) return;
    const outcome = await deliver(db, env, due.id, request);
    if (outcome === "failed" && due.attempts < MAX_ATTEMPTS) {
      await db.query(
        "update hub.mail_messages set status = 'scheduled', scheduled_at = $2, send_error = '' where id = $1 and status = 'draft' and send_error = 'failed'",
        [due.id, due.at],
      );
    }
  }
}
