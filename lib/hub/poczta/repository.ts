import { asUser, one, type Database, type Queryable } from "../../db/core.ts";
import { OWN_ZOHO_BOX } from "./connection.ts";
import type { ReportRow } from "./reports.ts";
import { htmlToText, inlineFileIds, sanitizeHtml } from "./html.ts";
import type {
  Counts, DraftInput, Filter, Folder, MailBox, MailEvent, MailFile, MailMessage, MailTemplate, TemplateInput, Thread, ThreadRow,
} from "./types.ts";

/** Почта Hub (только сервер). Все запросы через RLS от имени партнёра: $1 — фирма Hub, $2 — кто смотрит. */

// Письмо, которое показывает строка списка: последнее отправленное или полученное,
// а в «Szkice» и «Zaplanowane» — сам черновик. Чужие черновики не видны: их правит только автор.
const THREADS = (focus: string) => `
  select t.id, t.organization_id, t.subject, t.category, t.box_id, t.client_id, t.assignee_id, t.last_at,
         m.id as message_id, m.direction, m.status, m.from_name, m.from_email, m.recipients, m.body_text, m.author_id,
         m.send_error, coalesce(m.sent_at, m.scheduled_at, m.updated_at) as at,
         coalesce(m.direction = 'in' and (r.read_at is null or r.read_at < m.sent_at), false) as unread,
         coalesce(m.direction = 'in' and t.category = 'mail' and (t.closed_at is null or t.closed_at < m.sent_at), false) as waiting
    from hub.mail_threads t
    join lateral (
      select * from hub.mail_messages x
       where x.organization_id = t.organization_id and x.thread_id = t.id and ${focus}
       order by coalesce(x.sent_at, x.scheduled_at, x.updated_at) desc limit 1
    ) m on true
    left join hub.mail_reads r
      on r.organization_id = t.organization_id and r.thread_id = t.id and r.user_id = $2
   where t.organization_id = $1`;

const SENT = "x.sent_at is not null";
const FOLDER_SQL: Record<Folder, { focus: string; where: string }> = {
  wszystkie: { focus: SENT, where: "true" },
  odpowiedz: { focus: SENT, where: "waiting" },
  wyslane: { focus: "x.sent_at is not null and x.direction = 'out'", where: "category = 'mail'" },
  zaplanowane: { focus: "x.status = 'scheduled'", where: "true" },
  szkice: { focus: "x.status = 'draft' and x.author_id = $2", where: "true" },
  raporty: { focus: SENT, where: "category = 'report'" },
  powiadomienia: { focus: SENT, where: "category = 'notification'" },
  odbite: { focus: "x.sent_at is not null and x.direction = 'out'", where: "status = 'bounced'" },
};

export type ListQuery = { folder: Folder; boxId?: string; filter?: Filter; q?: string; limit?: number };

export function listThreads(db: Database, userId: string, organizationId: string, query: ListQuery) {
  const { focus, where } = FOLDER_SQL[query.folder];
  const q = query.q?.trim() ? `%${query.q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<ThreadRow>(
      `with th as (${THREADS(focus)})
       select th.id, th.subject, th.category, th.box_id as "boxId", th.client_id as "clientId", c.name as "clientName",
              th.assignee_id as "assigneeId", th.unread, th.waiting, th.message_id as "messageId", th.direction, th.status,
              th.from_name as "fromName", th.from_email as "fromEmail", th.recipients,
              left(regexp_replace(th.body_text, '\\s+', ' ', 'g'), 160) as snippet, th.at, th.send_error as "sendError",
              (select count(*)::int from hub.mail_events e
                where e.organization_id = $1 and e.message_id = th.message_id and e.type = 'opened') as opened,
              exists (select 1 from hub.mail_events e
                where e.organization_id = $1 and e.message_id = th.message_id and e.type = 'delivered') as delivered
         from th left join hub.clients c on c.organization_id = th.organization_id and c.id = th.client_id
        where ${where}
          and ($3::uuid is null or th.box_id = $3)
          and ($4::text <> 'nieprzeczytane' or th.unread)
          and ($4::text <> 'klienci' or th.client_id is not null)
          and ($5::text is null or th.subject ilike $5 or c.name ilike $5
               or exists (select 1 from hub.mail_messages s
                           where s.organization_id = $1 and s.thread_id = th.id
                             and (s.status <> 'draft' or s.author_id = $2)
                             and (s.body_text ilike $5 or s.from_name ilike $5 or s.from_email ilike $5 or s.recipients::text ilike $5)))
        order by th.at ${query.folder === "zaplanowane" ? "asc" : "desc"}, th.id
        limit $6`,
      [organizationId, userId, query.boxId ?? null, query.filter ?? "wszystkie", q, query.limit ?? 60],
    );
    return rows;
  });
}

/** Рапорты за год с небольшим: из них собираются таймлайны. Поиск и группировка дальше, в reports.ts. */
export function listReports(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<ReportRow>(
      `select t.id as "threadId", m.subject, m.recipients, m.status, m.sent_at as "sentAt", t.client_id as "clientId", c.name as "clientName",
              (select count(*)::int from hub.mail_events e where e.organization_id = $1 and e.message_id = m.id and e.type = 'opened') as opened,
              exists (select 1 from hub.mail_events e where e.organization_id = $1 and e.message_id = m.id and e.type = 'delivered') as delivered
         from hub.mail_threads t
         join hub.mail_messages m on m.organization_id = t.organization_id and m.thread_id = t.id and m.direction = 'out' and m.sent_at is not null
         left join hub.clients c on c.organization_id = t.organization_id and c.id = t.client_id
        where t.organization_id = $1 and t.category = 'report' and m.sent_at > now() - interval '400 days'
        order by m.sent_at desc limit 3000`,
      [organizationId],
    );
    return rows;
  });
}

/** Ящики и счётчики папок одним заходом в базу. */
export function mailOverview(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows: boxes } = await tx.query<MailBox>(
      `with th as (${THREADS(SENT)})
       select b.id, b.address, b.kind, b.provider, b.problem, b.synced_at as "syncedAt", b.connected_by as "connectedBy",
              (select count(*)::int from th where th.box_id = b.id and th.unread) as unread
         from hub.mail_boxes b where b.organization_id = $1 and $2::uuid is not null order by b.position, b.address`,
      [organizationId, userId],
    );
    const counts = await one<Counts>(
      tx,
      `with th as (${THREADS(SENT)})
       select (select count(*)::int from th where unread) as wszystkie,
              (select count(*)::int from th where waiting) as odpowiedz,
              (select count(*)::int from th where status = 'bounced') as odbite,
              (select count(distinct thread_id)::int from hub.mail_messages
                where organization_id = $1 and status = 'scheduled') as zaplanowane,
              (select count(distinct thread_id)::int from hub.mail_messages
                where organization_id = $1 and status = 'draft' and author_id = $2) as szkice`,
      [organizationId, userId],
    );
    const { templates } = (await one<{ templates: number }>(
      tx,
      "select count(*)::int as templates from hub.mail_templates where organization_id = $1",
      [organizationId],
    ))!;
    return { boxes, counts: counts ?? {}, templates };
  });
}

export function getThread(db: Database, userId: string, organizationId: string, id: string): Promise<Thread | null> {
  return asUser(db, userId, async (tx) => {
    const thread = await one<Omit<Thread, "messages" | "waiting" | "closed"> & { closedAt: string | null }>(
      tx,
      `select id, subject, category, box_id as "boxId", client_id as "clientId", assignee_id as "assigneeId",
              closed_at as "closedAt"
         from hub.mail_threads where organization_id = $1 and id = $2`,
      [organizationId, id],
    );
    if (!thread) return null;
    const { rows } = await tx.query<Omit<MailMessage, "files" | "events">>(
      `select id, direction, status, from_name as "fromName", from_email as "fromEmail", recipients, subject,
              body_html as "bodyHtml", body_text as "bodyText", author_id as "authorId", track,
              sent_at as "sentAt", scheduled_at as "scheduledAt", send_error as "sendError"
         from hub.mail_messages
        where organization_id = $1 and thread_id = $2 and (status <> 'draft' or author_id = $3)
        order by coalesce(sent_at, scheduled_at, updated_at), id`,
      [organizationId, id, userId],
    );
    const ids = rows.map((m) => m.id);
    const { rows: files } = await tx.query<MailFile & { messageId: string }>(
      `select id, message_id as "messageId", name, mime, size from hub.mail_files
        where organization_id = $1 and message_id = any($2::uuid[]) and not inline order by created_at, id`,
      [organizationId, ids],
    );
    const { rows: events } = await tx.query<MailEvent & { messageId: string }>(
      `select message_id as "messageId", type, detail, at, approx from hub.mail_events
        where organization_id = $1 and message_id = any($2::uuid[]) order by at, id`,
      [organizationId, ids],
    );
    const own = <T extends { messageId: string }>(list: T[], messageId: string) =>
      list.filter((x) => x.messageId === messageId).map((x) => {
        const copy: Partial<T> = { ...x };
        delete copy.messageId;
        return copy as Omit<T, "messageId">;
      });
    const messages = rows.map((m) => ({ ...m, files: own(files, m.id), events: own(events, m.id) }) as MailMessage);
    const last = messages.filter((m) => m.sentAt).at(-1);
    const { closedAt, ...rest } = thread;
    const inbound = last?.direction === "in" && thread.category === "mail";
    const closed = Boolean(inbound && closedAt && Date.parse(closedAt) >= Date.parse(last!.sentAt!));
    return { ...rest, messages, waiting: Boolean(inbound) && !closed, closed };
  });
}

export function markRead(db: Database, userId: string, organizationId: string, threadId: string, read = true) {
  return asUser(db, userId, (tx) =>
    read
      ? tx.query(
          `insert into hub.mail_reads (organization_id, thread_id, user_id, read_at) values ($1, $2, $3, now())
           on conflict (organization_id, thread_id, user_id) do update set read_at = now()`,
          [organizationId, threadId, userId],
        )
      : tx.query("delete from hub.mail_reads where organization_id = $1 and thread_id = $2 and user_id = $3", [
          organizationId, threadId, userId,
        ]),
  );
}

export type ThreadPatch = { closed: boolean } | { clientId: string | null } | { assigneeId: string | null };

export function updateThread(db: Database, userId: string, organizationId: string, id: string, patch: ThreadPatch) {
  const [set, value] =
    "closed" in patch
      ? ["closed_at = case when $3::boolean then now() end", patch.closed]
      : "clientId" in patch
        ? ["client_id = $3::uuid", patch.clientId]
        : ["assignee_id = $3::uuid", patch.assigneeId];
  return asUser(db, userId, (tx) =>
    tx.query(`update hub.mail_threads set ${set} where organization_id = $1 and id = $2`, [organizationId, id, value]),
  );
}

// ───────────────────────── Черновики и отправка ─────────────────────────

async function writeDraft(tx: Queryable, userId: string, organizationId: string, input: DraftInput) {
  const html = sanitizeHtml(input.bodyHtml);
  await tx.query(
    `insert into hub.mail_threads (id, organization_id, box_id, client_id, subject) values ($2, $1, $3, $4, $5)
     on conflict (id) do nothing`,
    [organizationId, input.threadId, input.boxId, input.clientId, input.subject],
  );
  // Новая ветка, в которой есть только этот черновик: тема, ящик и клиент следуют за ним.
  await tx.query(
    `update hub.mail_threads t set box_id = $3, client_id = $4, subject = $5
      where t.organization_id = $1 and t.id = $2
        and not exists (select 1 from hub.mail_messages m where m.organization_id = $1 and m.thread_id = $2 and m.id <> $6)`,
    [organizationId, input.threadId, input.boxId, input.clientId, input.subject, input.id],
  );
  const saved = await one<{ id: string }>(
    tx,
    `insert into hub.mail_messages as m
       (id, organization_id, thread_id, direction, status, from_name, from_email, recipients, subject, body_html, body_text, author_id, track)
     select $2, $1, $3, 'out', 'draft', trim(concat_ws(' ', p.first_name, p.last_name)), b.address,
            $5::jsonb, $6, $7, $8, $9, $10
       from hub.mail_boxes b
       -- Личный ящик подписан его владельцем, общий тем, кто пишет.
       left join hub.profiles p on p.organization_id = b.organization_id
        and case when b.kind = 'personal' then p.email = b.address else p.user_id = $9 end
      where b.organization_id = $1 and b.id = $4
     on conflict (id) do update
       set from_name = excluded.from_name, from_email = excluded.from_email, recipients = excluded.recipients,
           subject = excluded.subject, body_html = excluded.body_html, body_text = excluded.body_text, track = excluded.track
       where m.status = 'draft' and m.author_id = $9 and m.organization_id = $1 and m.thread_id = $3
     returning m.id`,
    [
      organizationId, input.id, input.threadId, input.boxId, JSON.stringify(input.recipients), input.subject, html,
      htmlToText(html), userId, input.track,
    ],
  );
  if (!saved) return false;
  const inline = inlineFileIds(html);
  await tx.query(
    `delete from hub.mail_files where organization_id = $1 and message_id = $2 and not (id = any($3::uuid[]))`,
    [organizationId, input.id, [...input.fileIds, ...inline]],
  );
  await tx.query(
    `update hub.mail_files set message_id = $2, inline = (id = any($4::uuid[]))
      where organization_id = $1 and id = any($3::uuid[]) and uploaded_by = $5 and (message_id is null or message_id = $2)`,
    [organizationId, input.id, [...input.fileIds, ...inline], inline, userId],
  );
  return true;
}

/** false: черновик уже отправлен или принадлежит другому. */
export function saveDraft(db: Database, userId: string, organizationId: string, input: DraftInput) {
  return asUser(db, userId, (tx) => writeDraft(tx, userId, organizationId, input));
}

/** queued: письмо взято в отправку, дальше его отправляет delivery.ts. */
export type SendOutcome = "sent" | "scheduled" | "queued" | "not_connected" | "own_box_needed" | "gone";

/**
 * Отправка. Ящик не подключён: письмо остаётся черновиком («not_connected»). Zoho: письмо становится
 * запланированным, а «сейчас» сразу помечается взятым в работу, чтобы очередь не отправила его второй раз.
 * Ящик «demo» только меняет статус в локальной базе, наружу ничего не уходит.
 */
export function sendDraft(
  db: Database, userId: string, organizationId: string, input: DraftInput, scheduledAt: string | null = null,
): Promise<SendOutcome> {
  return asUser(db, userId, async (tx) => {
    if (!(await writeDraft(tx, userId, organizationId, input))) return "gone";
    const box = await one<{ provider: string }>(
      tx, "select provider from hub.mail_boxes where organization_id = $1 and id = $2", [organizationId, input.boxId],
    );
    const real = box?.provider === "zoho" || box?.provider === "group";
    if (!real && box?.provider !== "demo") return "not_connected";
    if (box?.provider === "group") {
      const own = await one(tx, `select 1 from hub.mail_boxes o where o.organization_id = $1 and ${OWN_ZOHO_BOX("$2")}`, [organizationId, userId]);
      if (!own) return "own_box_needed";
    }
    if (scheduledAt || real) {
      await tx.query(
        `update hub.mail_messages set status = 'scheduled', scheduled_at = coalesce($3, now()), send_error = '', send_attempts = 0,
                sending_at = case when $3::timestamptz is null then now() end
          where organization_id = $1 and id = $2`,
        [organizationId, input.id, scheduledAt],
      );
      return scheduledAt ? "scheduled" : "queued";
    }
    await tx.query("update hub.mail_messages set status = 'sent', sent_at = now() where organization_id = $1 and id = $2", [
      organizationId, input.id,
    ]);
    await tx.query("insert into hub.mail_events (organization_id, message_id, type) values ($1, $2, 'sent')", [
      organizationId, input.id,
    ]);
    return "sent";
  });
}

/** Отменить отложенную отправку: письмо снова черновик того, кто отменил. false: оно уже уходит. */
export function cancelScheduled(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, async (tx) =>
    Boolean(await one(
      tx,
      `update hub.mail_messages set status = 'draft', scheduled_at = null, author_id = $3
        where organization_id = $1 and id = $2 and status = 'scheduled' and sending_at is null returning id`,
      [organizationId, id, userId],
    )),
  );
}

/** Удаляет черновик, а вместе с ним и ветку, если в ней больше ничего нет. */
export function deleteDraft(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, async (tx) => {
    const gone = await one<{ threadId: string }>(
      tx,
      `delete from hub.mail_messages where organization_id = $1 and id = $2 and status = 'draft' and author_id = $3
       returning thread_id as "threadId"`,
      [organizationId, id, userId],
    );
    if (!gone) return false;
    await tx.query(
      `delete from hub.mail_threads t where t.organization_id = $1 and t.id = $2
         and not exists (select 1 from hub.mail_messages m where m.organization_id = $1 and m.thread_id = $2)`,
      [organizationId, gone.threadId],
    );
    return true;
  });
}

// ───────────────────────── Шаблоны ─────────────────────────

export function listTemplates(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<MailTemplate>(
      `select id, name, category, subject, body_html as "bodyHtml" from hub.mail_templates
        where organization_id = $1
        order by array_position(array['offer','followup','onboarding','report','other'], category), name`,
      [organizationId],
    );
    return rows;
  });
}

export function saveTemplate(db: Database, userId: string, organizationId: string, input: TemplateInput) {
  return asUser(db, userId, (tx) =>
    input.id
      ? one<{ id: string }>(
          tx,
          `update hub.mail_templates set name = $3, category = $4, subject = $5, body_html = $6
            where organization_id = $1 and id = $2 returning id`,
          [organizationId, input.id, input.name, input.category, input.subject, sanitizeHtml(input.bodyHtml)],
        )
      : one<{ id: string }>(
          tx,
          `insert into hub.mail_templates (organization_id, name, category, subject, body_html)
           values ($1, $2, $3, $4, $5) returning id`,
          [organizationId, input.name, input.category, input.subject, sanitizeHtml(input.bodyHtml)],
        ),
  );
}

export function deleteTemplate(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, (tx) =>
    tx.query("delete from hub.mail_templates where organization_id = $1 and id = $2", [organizationId, id]),
  );
}

// ───────────────────────── Файлы ─────────────────────────

export function saveFile(
  db: Database, userId: string, organizationId: string, file: { name: string; mime: string; content: Uint8Array },
) {
  return asUser(db, userId, async (tx) => {
    // Загружены, но так и не попали в письмо.
    await tx.query(
      `delete from hub.mail_files where organization_id = $1 and uploaded_by = $2 and message_id is null
        and created_at < now() - interval '1 day'`,
      [organizationId, userId],
    );
    return one<MailFile>(
      tx,
      `insert into hub.mail_files (organization_id, name, mime, size, content, uploaded_by)
       values ($1, $2, $3, $4, $5, $6) returning id, name, mime, size`,
      [organizationId, file.name, file.mime, file.content.byteLength, file.content, userId],
    );
  });
}

export function getFile(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, (tx) =>
    one<{ name: string; mime: string; content: Uint8Array }>(
      tx, "select name, mime, content from hub.mail_files where organization_id = $1 and id = $2", [organizationId, id],
    ),
  );
}

// ───────────────────────── Клиент рядом с письмом ─────────────────────────

export type MailClient = { id: string; name: string; contacts: { name: string; email: string }[] };

export type ClientCard = {
  id: string; name: string; about: string; ownerId: string | null; links: { kind: string; url: string; label: string }[];
};

/** Карточка клиента для панели рядом с письмом. */
export function getClientCard(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, (tx) =>
    one<ClientCard>(
      tx,
      `select c.id, c.name, c.about, c.owner_id as "ownerId",
              coalesce((select json_agg(json_build_object('kind', l.kind, 'url', l.url, 'label', l.label) order by l.created_at, l.id)
                 from hub.client_links l where l.organization_id = c.organization_id and l.client_id = c.id), '[]') as links
         from hub.clients c where c.organization_id = $1 and c.id = $2`,
      [organizationId, id],
    ),
  );
}

/** Клиенты с контактами: выбор адресата и привязка ветки. */
export function listMailClients(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<MailClient>(
      `select c.id, c.name,
              coalesce((select json_agg(json_build_object('name', p.name, 'email', p.email) order by p.created_at, p.id)
                 from hub.client_contacts p
                where p.organization_id = c.organization_id and p.client_id = c.id and p.email <> ''), '[]') as contacts
         from hub.clients c where c.organization_id = $1 and c.archived_at is null order by lower(c.name)`,
      [organizationId],
    );
    return rows;
  });
}
