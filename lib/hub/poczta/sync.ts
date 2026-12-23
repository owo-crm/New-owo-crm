import { asService, one, type Database, type Queryable } from "../../db/core.ts";
import { t } from "../../i18n.ts";
import { apiFor, claimConnection, type Connection } from "./connection.ts";
import { baseSubject, cleanLine, fileName, isReplySubject, isRobot, mailToText, mimeOf, parseAddresses } from "./incoming.ts";
import { MAX_FILE, type Person } from "./types.ts";
import { ZohoError, type Env, type Fetch, type ZohoApi, type ZohoEntry } from "./zoho.ts";

/**
 * Приём писем из Zoho: «Inbox» и «Sent» каждого подключения, раз в минуту.
 * Сначала спрашиваем список, потом загружаем только те письма, которых у нас нет.
 */
const PAGE = 200;
const PER_RUN = 40;
const PER_FIRST_RUN = 100;
const PARALLEL = 4;
/** Картинка меньше этого размера внутри письма: значок или логотип из подписи. */
const SMALL_INLINE = 20_000;

type Box = { id: string; address: string; kind: string; provider: string; connectionId: string | null };
type Found = {
  entry: ZohoEntry; folder: string; direction: "in" | "out"; box: Box; at: string; writtenAt: string | null;
  from: Person; recipients: Person[]; subject: string; read: boolean;
};
type NewFile = { name: string; mime: string; content: Uint8Array };

const externalId = (account: string, id: string) => `${account}:${id}`;

/** Чьё это письмо. null: копия письма на общий ящик, который загружает другое подключение. */
function sort(entry: ZohoEntry, folder: string, direction: "in" | "out", connectionId: string, boxes: Box[]): Found | null {
  // Письма группы приходят в ящик каждого участника, поэтому группа своя для любого подключения.
  const own = boxes.filter((b) => b.connectionId === connectionId || b.provider === "group");
  const from: Person = { name: "", email: parseAddresses(entry.fromAddress)[0]?.email ?? "" };
  const sender = cleanLine(entry.sender, 200);
  if (sender && !sender.includes("@")) from.name = sender.replace(/"/g, "");
  const recipients = parseAddresses(`${entry.toAddress},${entry.ccAddress}`);
  const has = (b: Box) => (direction === "out" ? from.email === b.address : recipients.some((r) => r.email === b.address));
  const match = own.filter(has).sort((a, b) => Number(b.kind === "shared") - Number(a.kind === "shared"))[0];
  if (!match && direction === "in" && boxes.some((b) => b.connectionId && b.connectionId !== connectionId && has(b))) return null;
  const box = match ?? own.find((b) => b.kind === "personal") ?? own.find((b) => b.provider !== "group");
  const time = Number(entry.receivedTime) || Number(entry.sentDateInGMT);
  if (!box || !time) return null;
  const written = Number(entry.sentDateInGMT);
  return {
    entry, folder, direction, box, from, recipients, at: new Date(Math.min(time, Date.now())).toISOString(),
    writtenAt: written > 0 && written < 4e12 ? new Date(written).toISOString() : null,
    subject: cleanLine(entry.subject, 500), read: entry.status === "1",
  };
}

/** Новые письма папки. Листаем, пока не дойдём до уже загруженных, а в первый раз до начала срока. */
async function findNew(db: Database, api: ZohoApi, c: Connection, boxes: Box[], folder: string, direction: "in" | "out") {
  const since = Date.parse(c.importSince);
  const found: Found[] = [];
  for (let page = 0; page < 25; page++) {
    const entries = await api.list(c.accountId, folder, page * PAGE + 1, PAGE);
    const { rows } = await db.query<{ id: string }>(
      `select external_id as id from hub.mail_messages where organization_id = $1 and external_id = any($2::text[])
       union all select external_id from hub.mail_copies where organization_id = $1 and external_id = any($2::text[])`,
      [c.organizationId, entries.map((e) => externalId(c.accountId, e.messageId))],
    );
    const known = new Set(rows.map((r) => r.id));
    let old = false;
    for (const entry of entries) {
      if (known.has(externalId(c.accountId, entry.messageId))) continue;
      if ((Number(entry.receivedTime) || Number(entry.sentDateInGMT)) < since) {
        old = true;
        continue;
      }
      const item = sort(entry, folder, direction, c.id, boxes);
      if (item && !(await asService(db, (tx) => linkCopy(tx, c, item)))) found.push(item);
    }
    if (entries.length < PAGE || old || (c.backfilled && known.size)) break;
  }
  return found;
}

export async function syncConnection(db: Database, env: Env, c: Connection, request: Fetch = fetch) {
  const api = apiFor(db, env, c, request);
  const { rows: boxes } = await db.query<Box>(
    `select id, address, kind, provider, connection_id as "connectionId" from hub.mail_boxes where organization_id = $1 and kind <> 'system'`,
    [c.organizationId],
  );
  const found = [
    ...(await findNew(db, api, c, boxes, c.inboxId, "in")),
    ...(await findNew(db, api, c, boxes, c.sentId, "out")),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  // Обычно от старых к новым: ничего не потеряется, если остановиться на середине.
  // В первый раз от новых к старым, чтобы свежие письма появились сразу.
  const batch = c.backfilled ? found.slice(0, PER_RUN) : found.slice(-PER_FIRST_RUN);
  let stored = 0;
  for (let i = 0; i < batch.length; i += PARALLEL) {
    const loaded = await Promise.all(batch.slice(i, i + PARALLEL).map(async (item) => ({ item, ...(await load(api, c.accountId, item)) })));
    // Запись по очереди: письма одной ветки не создадут две ветки.
    for (const { item, text, files } of loaded) {
      if (await asService(db, (tx) => store(tx, c, item, text, files))) stored++;
    }
  }
  const complete = batch.length === found.length;
  await db.query("update hub.mail_connections set backfilled = backfilled or $2, failures = 0, next_sync_at = $3 where id = $1", [
    c.id, complete, new Date(Date.now() + (complete ? 55_000 : 5_000)).toISOString(),
  ]);
  await db.query("update hub.mail_boxes set synced_at = now(), problem = '' where organization_id = $1 and (connection_id = $2 or provider = 'group')", [
    c.organizationId, c.id,
  ]);
  return stored;
}

async function load(api: ZohoApi, account: string, found: Found) {
  try {
    return await loadBody(api, account, found);
  } catch (error) {
    // Zoho не отдаёт одно письмо: показываем его без текста, чтобы оно не остановило приём остальных.
    if (error instanceof ZohoError && error.kind === "rejected") return { text: t("hub.mail.unreadable"), files: [] };
    throw error;
  }
}

async function loadBody(api: ZohoApi, account: string, { entry, folder }: Found) {
  let text = mailToText(await api.content(account, folder, entry.messageId));
  const files: NewFile[] = [];
  if (entry.hasAttachment || entry.hasInline) {
    for (const a of (await api.attachments(account, folder, entry.messageId)).slice(0, 30)) {
      if (a.inline && a.attachmentSize < SMALL_INLINE) continue;
      const name = fileName(a.attachmentName);
      const content = a.attachmentSize <= MAX_FILE ? await api.download(account, folder, entry.messageId, a.attachmentId) : null;
      if (content && content.byteLength <= MAX_FILE) files.push({ name, mime: mimeOf(name), content });
      else text += `\n\n${t("hub.mail.bigFile", { name })}`;
    }
  }
  return { text: text.trim(), files };
}

async function store(tx: Queryable, c: Connection, m: Found, text: string, files: NewFile[]) {
  const id = externalId(c.accountId, m.entry.messageId);
  const thread = m.entry.threadId ? externalId(c.accountId, m.entry.threadId) : null;
  if (m.direction === "out" && (await linkOwn(tx, c.organizationId, m, id, thread))) return false;
  if (await linkCopy(tx, c, m)) return false;
  const others = m.direction === "in" ? [m.from] : m.recipients;
  const threadId = (await findThread(tx, c.organizationId, m, thread, others)) ?? (await createThread(tx, c, m, others));
  const row = await one<{ id: string }>(
    tx,
    `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_name, from_email, recipients, subject,
                                    body_text, track, sent_at, external_id, external_thread, written_at)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, false, $10, $11, $12, $13)
     on conflict (organization_id, external_id) where external_id is not null do nothing returning id`,
    [
      c.organizationId, threadId, m.direction, m.direction === "in" ? "received" : "sent", m.from.name, m.from.email,
      JSON.stringify(m.recipients), m.subject, text, m.at, id, thread, m.writtenAt,
    ],
  );
  if (!row) return false;
  for (const f of files) {
    await tx.query(
      "insert into hub.mail_files (organization_id, message_id, name, mime, size, content) values ($1, $2, $3, $4, $5, $6)",
      [c.organizationId, row.id, f.name, f.mime, f.content.byteLength, f.content],
    );
  }
  await markRead(tx, c, m, threadId);
  return true;
}

/** Прочитано в Zoho: в Hub письмо уже не новое ни для кого. Копию письма группы прочитал только владелец ящика. */
async function markRead(tx: Queryable, c: Connection, m: Found, threadId: string) {
  if (m.direction !== "in" || !m.read) return;
  await tx.query(
    `insert into hub.mail_reads (organization_id, thread_id, user_id, read_at)
     select $1, $2, user_id, $3 from hub.profiles where organization_id = $1 and (not $4::boolean or user_id = $5)
     on conflict (organization_id, thread_id, user_id) do update set read_at = greatest(hub.mail_reads.read_at, excluded.read_at)`,
    [c.organizationId, threadId, m.at, m.box.provider === "group", c.userId],
  );
}

/**
 * Письмо группы уже загружено из ящика другого участника: запоминаем номер копии и второй раз не показываем.
 * Сверяем дату из самого письма, она у копий одна. Лучше показать письмо дважды, чем потерять чужое похожее,
 * поэтому время получения годится только для писем, загруженных до появления этой даты.
 */
async function linkCopy(tx: Queryable, c: Connection, m: Found) {
  if (m.box.provider !== "group" || m.direction !== "in") return false;
  // Два ящика могут загружаться одновременно, например во время выкладки.
  await tx.query("select pg_advisory_xact_lock(hashtext($1))", [`hub-mail-group:${m.box.id}`]);
  const row = await one<{ threadId: string }>(
    tx,
    `with same as (
       select x.id, x.thread_id from hub.mail_messages x
         join hub.mail_threads t on t.organization_id = x.organization_id and t.id = x.thread_id
        where x.organization_id = $1 and t.box_id = $2 and x.direction = 'in' and x.from_email = $3 and x.subject = $4
          and x.external_id not like $5
          and (x.written_at = $6 or (x.written_at is null and x.sent_at between $7::timestamptz - interval '2 minutes' and $7::timestamptz + interval '2 minutes'))
          and not exists (select 1 from hub.mail_copies k where k.organization_id = $1 and k.message_id = x.id and k.external_id like $5)
        order by abs(extract(epoch from x.sent_at - $7::timestamptz)) limit 1),
     copy as (
       insert into hub.mail_copies (organization_id, external_id, message_id) select $1, $8, id from same
       on conflict do nothing)
     select thread_id as "threadId" from same`,
    [c.organizationId, m.box.id, m.from.email, m.subject, `${c.accountId}:%`, m.writtenAt, m.at, externalId(c.accountId, m.entry.messageId)],
  );
  if (row) await markRead(tx, c, m, row.threadId);
  return Boolean(row);
}

/** Письмо, отправленное из Hub, приходит в «Sent»: дописываем ему номер, а не создаём копию. */
async function linkOwn(tx: Queryable, organizationId: string, m: Found, id: string, thread: string | null) {
  const row = await one<{ id: string; was: string }>(
    tx,
    `with own as (
       select id, status from hub.mail_messages
        where organization_id = $1 and external_id is null and direction = 'out' and author_id is not null
          and from_email = $2 and subject = $3 and recipients @> $4::jsonb
          and (status in ('sent', 'bounced') or sending_at is not null)
          and coalesce(sent_at, sending_at) between $5::timestamptz - interval '10 minutes' and $5::timestamptz + interval '10 minutes'
        order by abs(extract(epoch from coalesce(sent_at, sending_at) - $5::timestamptz)) limit 1 for update)
     update hub.mail_messages x
        set external_id = $6, external_thread = $7, send_error = '', scheduled_at = null, sent_at = coalesce(x.sent_at, $5),
            status = case when x.status = 'bounced' then 'bounced' else 'sent' end
       from own where x.organization_id = $1 and x.id = own.id returning x.id, own.status as was`,
    [organizationId, m.from.email, m.subject, JSON.stringify(m.recipients.slice(0, 1).map((r) => ({ email: r.email }))), m.at, id, thread],
  );
  if (row && row.was !== "sent" && row.was !== "bounced") {
    await tx.query("insert into hub.mail_events (organization_id, message_id, type, at) values ($1, $2, 'sent', $3)", [
      organizationId, row.id, m.at,
    ]);
  }
  return Boolean(row);
}

async function findThread(tx: Queryable, organizationId: string, m: Found, thread: string | null, others: Person[]) {
  if (thread) {
    const same = await one<{ id: string }>(
      tx, "select thread_id as id from hub.mail_messages where organization_id = $1 and external_thread = $2 limit 1", [organizationId, thread],
    );
    if (same) return same.id;
  }
  // Zoho мог начать новую цепочку. «Re:» с той же темой от того же человека продолжает прежнюю ветку.
  if (!isReplySubject(m.subject) || !baseSubject(m.subject)) return null;
  const { rows } = await tx.query<{ id: string; subject: string }>(
    `select t.id, t.subject from hub.mail_threads t
      where t.organization_id = $1 and t.box_id = $2 and t.last_at > $3::timestamptz - interval '60 days'
        and exists (select 1 from hub.mail_messages x where x.organization_id = $1 and x.thread_id = t.id and x.sent_at is not null
                     and (x.from_email = any($4::text[]) or exists
                          (select 1 from jsonb_array_elements(x.recipients) r where r->>'email' = any($4::text[]))))
      order by t.last_at desc limit 50`,
    [organizationId, m.box.id, m.at, others.map((p) => p.email)],
  );
  return rows.find((r) => baseSubject(r.subject) === baseSubject(m.subject))?.id ?? null;
}

async function createThread(tx: Queryable, c: Connection, m: Found, others: Person[]) {
  const client = await clientByEmail(tx, c.organizationId, others.map((p) => p.email));
  const robot = m.direction === "in" && !client && isRobot(m.from.email);
  // Старая почта из первой загрузки не должна вся попасть в «Do odpowiedzi»: там остаются только клиенты.
  const closed = !c.backfilled && !client;
  const { id } = (await one<{ id: string }>(
    tx,
    `insert into hub.mail_threads (organization_id, box_id, client_id, subject, category, closed_at)
     values ($1, $2, $3, $4, $5, case when $6::boolean then now() end) returning id`,
    [c.organizationId, m.box.id, client, m.subject, robot ? "notification" : "mail", closed],
  ))!;
  return id;
}

export async function clientByEmail(tx: Queryable, organizationId: string, emails: string[]) {
  const row = await one<{ id: string }>(
    tx,
    `select p.client_id as id from hub.client_contacts p join hub.clients c on c.organization_id = p.organization_id and c.id = p.client_id
      where p.organization_id = $1 and lower(p.email) = any($2::text[]) order by c.archived_at nulls first, p.created_at limit 1`,
    [organizationId, emails],
  );
  return row?.id ?? null;
}

/** Все подключения, которым пора. Ошибка одного не мешает остальным. */
export async function syncZoho(db: Database, env: Env, request: Fetch = fetch) {
  for (let i = 0; i < 20; i++) {
    const connection = await claimConnection(db);
    if (!connection) return;
    try {
      await syncConnection(db, env, connection, request);
    } catch (error) {
      const auth = error instanceof ZohoError && error.kind === "auth";
      console.error("[hub-mail]", (error as Error).message);
      // Доступ отозван: раз в час проверяем, вдруг подключили заново. Иначе пауза 2, 4, 8… минут, не больше часа.
      const minutes = auth ? 60 : Math.min(60, 2 ** Math.min(connection.failures + 1, 6));
      await db.query("update hub.mail_connections set failures = failures + 1, next_sync_at = now() + make_interval(mins => $2) where id = $1", [
        connection.id, minutes,
      ]);
      // Одна неудача бывает случайной, о ней не сообщаем.
      if (auth || connection.failures >= 2) {
        await db.query("update hub.mail_boxes set problem = $3 where organization_id = $1 and connection_id = $2", [
          connection.organizationId, connection.id, auth ? "auth" : "sync",
        ]);
      }
    }
  }
}
