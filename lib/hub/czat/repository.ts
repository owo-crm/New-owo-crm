import { asUser, one, type Database, type Queryable } from "../../db/core.ts";
import type { Who } from "../clients-repository.ts";
import {
  PAGE, mentionedIds, refsIn, type ChatChannel, type ChatFile, type ChatHit, type ChatMessage, type ChatPage, type ChatRef, type NewMessage,
} from "./chat.ts";

/** Запросы чата Hub (только сервер, через RLS от имени пользователя: личный канал третьему не виден). */

// ───────────────────────── Каналы ─────────────────────────

/** Каналы с последним сообщением и счётчиками. Канал архивного клиента виден, только если там есть непрочитанное. */
export function listChannels(db: Database, { userId, organizationId }: Who) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<ChatChannel>(
      `select c.id, c.kind, coalesce(c.name, k.name, '') as name, c.client_id as "clientId", k.stage,
              case when c.user_a = $2 then c.user_b else c.user_a end as "personId",
              l.last, n.unread, n.mentions, r.read_at as "readAt"
         from hub.chat_channels c
         left join hub.clients k on k.organization_id = c.organization_id and k.id = c.client_id
         left join hub.chat_reads r on r.organization_id = c.organization_id and r.channel_id = c.id and r.user_id = $2
         left join lateral (
           select json_build_object('at', m.created_at, 'authorId', m.author_id, 'body', left(m.body, 300),
                    'files', (select count(*) from hub.chat_files f
                               where f.organization_id = m.organization_id and f.message_id = m.id)) as last
             from hub.chat_messages m
            where m.organization_id = c.organization_id and m.channel_id = c.id and m.deleted_at is null
            order by m.created_at desc, m.id desc limit 1) l on true
         cross join lateral (
           select count(*)::int as unread,
                  (count(*) filter (where c.kind = 'direct' or $2 = any(m.mentions)))::int as mentions
             from hub.chat_messages m
            where m.organization_id = c.organization_id and m.channel_id = c.id and m.deleted_at is null
              and m.author_id is distinct from $2 and m.created_at > coalesce(r.read_at, '-infinity')) n
        where c.organization_id = $1 and c.archived_at is null and (k.archived_at is null or n.unread > 0)
        order by c.kind = 'team' desc, c.created_at, lower(coalesce(c.name, k.name)), c.id`,
      [organizationId, userId],
    );
    return rows;
  });
}

/** Личный канал с человеком: уже есть или создаётся. null = такого человека в команде нет. */
export function openDirect(db: Database, { userId, organizationId }: Who, personId: string) {
  return asUser(db, userId, async (tx) => {
    const member = await one(tx, "select 1 from hub.profiles where organization_id = $1 and user_id = $2", [organizationId, personId]);
    if (!member || personId === userId) return null;
    const pair = [organizationId, userId, personId];
    await tx.query(
      `insert into hub.chat_channels (organization_id, kind, user_a, user_b)
       values ($1, 'direct', least($2::uuid, $3::uuid), greatest($2::uuid, $3::uuid)) on conflict do nothing`,
      pair,
    );
    const row = await one<{ id: string }>(
      tx,
      `select id from hub.chat_channels where organization_id = $1 and kind = 'direct'
          and user_a = least($2::uuid, $3::uuid) and user_b = greatest($2::uuid, $3::uuid)`,
      pair,
    );
    return row?.id ?? null;
  });
}

/** Новый общий канал. Имя занято (в том числе скрытым каналом) → открывается существующий. */
export function createChannel(db: Database, { userId, organizationId }: Who, name: string) {
  return asUser(db, userId, async (tx) => {
    const row = await one<{ id: string }>(
      tx,
      `insert into hub.chat_channels (organization_id, kind, name, created_by) values ($1, 'team', $2, $3)
       on conflict do nothing returning id`,
      [organizationId, name, userId],
    );
    if (row) return row.id;
    const old = await one<{ id: string }>(
      tx,
      `update hub.chat_channels set archived_at = null
        where organization_id = $1 and kind = 'team' and lower(name) = lower($2) returning id`,
      [organizationId, name],
    );
    return old!.id;
  });
}

/** Переименовать или скрыть общий канал. "taken" = имя занято другим каналом. */
export function updateChannel(db: Database, { userId, organizationId }: Who, id: string, patch: { name: string } | { archived: boolean }) {
  return asUser(db, userId, async (tx) => {
    if ("name" in patch) {
      const taken = await one(
        tx, "select 1 from hub.chat_channels where organization_id = $1 and kind = 'team' and lower(name) = lower($2) and id <> $3",
        [organizationId, patch.name, id],
      );
      if (taken) return "taken" as const;
    }
    const [column, value] = "name" in patch ? ["name = $3", patch.name] : ["archived_at = case when $3::boolean then now() end", patch.archived];
    const row = await one(
      tx, `update hub.chat_channels set ${column} where organization_id = $1 and id = $2 and kind = 'team' returning id`,
      [organizationId, id, value],
    );
    return row ? ("ok" as const) : ("gone" as const);
  });
}

export function clientChannel(db: Database, { userId, organizationId }: Who, clientId: string) {
  return asUser(db, userId, async (tx) => {
    const row = await one<{ id: string }>(
      tx, "select id from hub.chat_channels where organization_id = $1 and client_id = $2", [organizationId, clientId],
    );
    return row?.id ?? null;
  });
}

/** Прочитано всё, что сейчас есть в канале. */
export function markRead(db: Database, { userId, organizationId }: Who, channelId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query(
      `insert into hub.chat_reads (organization_id, channel_id, read_at)
       select $1::uuid, $2::uuid, max(created_at) from hub.chat_messages
        where organization_id = $1 and channel_id = $2 having max(created_at) is not null
       on conflict (organization_id, channel_id, user_id) do update set read_at = excluded.read_at
        where chat_reads.read_at < excluded.read_at
       returning 1`,
      [organizationId, channelId],
    );
    // Другие вкладки этого же человека снимают счётчик.
    if (rows.length) await signal(tx, { org: organizationId, kind: "read", channel: channelId, to: [userId] });
  });
}

const signal = (tx: Queryable, payload: object) => tx.query("select pg_notify('hub_chat', $1)", [JSON.stringify(payload)]);

/** «Ivan pisze…»: в базе ничего не остаётся. Видят те, кому виден канал. */
export function signalTyping(db: Database, { userId, organizationId }: Who, channelId: string) {
  return asUser(db, userId, async (tx) => {
    const c = await one<{ a: string | null; b: string | null }>(
      tx, "select user_a as a, user_b as b from hub.chat_channels where organization_id = $1 and id = $2", [organizationId, channelId],
    );
    if (c) await signal(tx, { org: organizationId, kind: "typing", channel: channelId, user: userId, to: c.a ? [c.a, c.b] : null });
  });
}

// ───────────────────────── Сообщения ─────────────────────────

type Row = Omit<ChatMessage, "refs">;
const SELECT = `select m.id, m.channel_id as "channelId", m.parent_id as "parentId", m.author_id as "authorId",
    case when m.deleted_at is null then m.body else '' end as body,
    m.created_at as "createdAt", m.edited_at as "editedAt", m.deleted_at is not null as deleted,
    coalesce((select json_agg(json_build_object('id', f.id, 'name', f.name, 'mime', f.mime, 'size', f.size) order by f.created_at, f.id)
       from hub.chat_files f
      where f.organization_id = m.organization_id and f.message_id = m.id and m.deleted_at is null), '[]') as files,
    coalesce((select json_agg(json_build_object('emoji', x.emoji, 'users', x.users) order by x.first)
       from (select r.emoji, json_agg(r.user_id order by r.created_at) as users, min(r.created_at) as first
               from hub.chat_reactions r
              where r.organization_id = m.organization_id and r.message_id = m.id and m.deleted_at is null
              group by r.emoji) x), '[]') as reactions,
    coalesce((select json_agg(json_build_object('id', t.id, 'title', t.title, 'status', t.status) order by ct.created_at, t.id)
       from hub.chat_tasks ct join hub.tasks t on t.organization_id = ct.organization_id and t.id = ct.task_id
      where ct.organization_id = m.organization_id and ct.message_id = m.id and m.deleted_at is null), '[]') as tasks,
    (select case when count(*) > 0 then json_build_object('count', count(*), 'lastAt', max(p.created_at),
              'users', array_agg(distinct p.author_id) filter (where p.author_id is not null)) end
       from hub.chat_messages p
      where p.organization_id = m.organization_id and p.parent_id = m.id and p.deleted_at is null) as replies
  from hub.chat_messages m`;
/** Удалённое видно, только пока под ним есть живые ответы. */
const SHOWN = `(m.deleted_at is null or exists (select 1 from hub.chat_messages p
    where p.organization_id = m.organization_id and p.parent_id = m.id and p.deleted_at is null))`;

/** Добавляет карточки задач, клиентов и писем, на которые ссылаются сообщения. */
async function withRefs(tx: Queryable, organizationId: string, rows: Row[]): Promise<ChatMessage[]> {
  const keys = rows.map((m) => refsIn(m.body));
  const ids = (kind: ChatRef["kind"]) => [...new Set(keys.flat().filter((k) => k.kind === kind).map((k) => k.id))];
  const found = new Map<string, ChatRef>();
  const load = async (kind: ChatRef["kind"], sql: string) => {
    const wanted = ids(kind);
    if (!wanted.length) return;
    const { rows: cards } = await tx.query<ChatRef>(sql, [organizationId, wanted]);
    for (const card of cards) found.set(card.id, { ...card, kind } as ChatRef);
  };
  await load("task",
    `select t.id, t.title, t.status, t.due_on as "dueOn", t.assignee_id as "assigneeId", c.name as note
       from hub.tasks t left join hub.clients c on c.organization_id = t.organization_id and c.id = t.client_id
      where t.organization_id = $1 and t.id = any($2::uuid[])`);
  await load("client", "select id, name as title, stage from hub.clients where organization_id = $1 and id = any($2::uuid[])");
  await load("mail",
    `select t.id, t.subject as title, c.name as note
       from hub.mail_threads t left join hub.clients c on c.organization_id = t.organization_id and c.id = t.client_id
      where t.organization_id = $1 and t.id = any($2::uuid[])`);
  return rows.map((m, i) => ({ ...m, refs: keys[i].flatMap((k) => found.get(k.id) ?? []) }));
}

const readMessage = async (tx: Queryable, organizationId: string, id: string) => {
  const { rows } = await tx.query<Row>(`${SELECT} where m.organization_id = $1 and m.id = $2`, [organizationId, id]);
  return (await withRefs(tx, organizationId, rows))[0] ?? null;
};
export const getMessage = (db: Database, { userId, organizationId }: Who, id: string) =>
  asUser(db, userId, (tx) => readMessage(tx, organizationId, id));

/**
 * Лента канала без ответов из веток. Без уточнения последние сообщения; before и after листают,
 * around открывает место вокруг сообщения (из поиска или по ссылке).
 */
export function listMessages(
  db: Database, { userId, organizationId }: Who, channelId: string,
  at: { before?: string; after?: string; around?: string } = {}, limit = PAGE,
): Promise<ChatPage> {
  return asUser(db, userId, async (tx) => {
    const side = async (older: boolean, from: string | undefined, inclusive: boolean, n: number) => {
      const op = (older ? "<" : ">") + (inclusive ? "=" : "");
      const dir = older ? "desc" : "asc";
      const { rows } = await tx.query<Row>(
        `${SELECT} where m.organization_id = $1 and m.channel_id = $2 and m.parent_id is null and ${SHOWN}
            and ($3::uuid is null or (m.created_at, m.id) ${op}
              (select a.created_at, a.id from hub.chat_messages a where a.organization_id = $1 and a.id = $3::uuid))
          order by m.created_at ${dir}, m.id ${dir} limit $4`,
        [organizationId, channelId, from ?? null, n + 1],
      );
      return { rows: rows.slice(0, n), more: rows.length > n };
    };
    const older = at.after ? { rows: [], more: true } : await side(true, at.around ?? at.before, Boolean(at.around), limit);
    const newer = at.after || at.around ? await side(false, at.after ?? at.around, false, limit) : { rows: [], more: Boolean(at.before) };
    return {
      items: await withRefs(tx, organizationId, [...older.rows.reverse(), ...newer.rows]),
      before: older.more,
      after: newer.more,
    };
  });
}

/** Ветка: первое сообщение и ответы по времени. null = нет такой или она чужая. */
export function getThread(db: Database, { userId, organizationId }: Who, rootId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<Row>(
      `${SELECT} where m.organization_id = $1
          and ((m.id = $2 and m.parent_id is null) or (m.parent_id = $2 and m.deleted_at is null))
        order by m.parent_id nulls first, m.created_at, m.id limit 1000`,
      [organizationId, rootId],
    );
    return rows[0]?.id === rootId ? withRefs(tx, organizationId, rows) : null;
  });
}

const teamIds = async (tx: Queryable, organizationId: string) =>
  (await tx.query<{ id: string }>("select user_id as id from hub.profiles where organization_id = $1", [organizationId])).rows.map((r) => r.id);

/** Отправка. Повтор с тем же id безопасен: вернётся уже сохранённое сообщение. */
export function sendMessage(db: Database, { userId, organizationId }: Who, input: NewMessage) {
  return asUser(db, userId, async (tx) => {
    const mentions = mentionedIds(input.body, await teamIds(tx, organizationId));
    const { rows } = await tx.query(
      `insert into hub.chat_messages (id, organization_id, channel_id, parent_id, body, mentions)
       values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing returning id`,
      [input.id, organizationId, input.channelId, input.parentId, input.body, mentions],
    );
    if (rows.length && input.fileIds.length) {
      await tx.query(
        `update hub.chat_files set message_id = $2
          where organization_id = $1 and id = any($3::uuid[]) and message_id is null and uploaded_by = $4`,
        [organizationId, input.id, input.fileIds, userId],
      );
    }
    return readMessage(tx, organizationId, input.id);
  });
}

/** Текст меняет только автор (RLS). Пустой текст можно оставить, только если есть файлы. */
export function editMessage(db: Database, { userId, organizationId }: Who, id: string, body: string) {
  return asUser(db, userId, async (tx) => {
    const mentions = mentionedIds(body, await teamIds(tx, organizationId));
    const { rows } = await tx.query(
      `update hub.chat_messages m set body = $3, mentions = $4, edited_at = now()
        where organization_id = $1 and id = $2 and author_id = $5 and deleted_at is null
          and ($3 <> '' or exists (select 1 from hub.chat_files f where f.organization_id = $1 and f.message_id = m.id))
        returning id`,
      [organizationId, id, body, mentions, userId],
    );
    return rows.length ? readMessage(tx, organizationId, id) : null;
  });
}

/** Удаление мягкое: «Cofnij» возвращает сообщение вместе с файлами и реакциями. */
export function setDeleted(db: Database, { userId, organizationId }: Who, id: string, deleted: boolean) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query(
      `update hub.chat_messages set deleted_at = case when $3::boolean then now() end
        where organization_id = $1 and id = $2 and author_id = $4 returning id`,
      [organizationId, id, deleted, userId],
    );
    return rows.length > 0;
  });
}

export function setReaction(db: Database, { userId, organizationId }: Who, id: string, emoji: string, on: boolean) {
  return asUser(db, userId, async (tx) => {
    await tx.query(
      on
        ? "insert into hub.chat_reactions (organization_id, message_id, emoji) values ($1, $2, $3) on conflict do nothing"
        : `delete from hub.chat_reactions where organization_id = $1 and message_id = $2 and emoji = $3 and user_id = (select auth.uid())`,
      [organizationId, id, emoji],
    );
    return true;
  });
}

export function linkTask(db: Database, { userId, organizationId }: Who, messageId: string, taskId: string) {
  return asUser(db, userId, async (tx) => {
    await tx.query("insert into hub.chat_tasks (organization_id, message_id, task_id) values ($1, $2, $3) on conflict do nothing", [
      organizationId, messageId, taskId,
    ]);
    return readMessage(tx, organizationId, messageId);
  });
}

/** Поиск по всем доступным каналам без учёта регистра и польских букв: «lodz» находит «Łódź». */
export function searchMessages(db: Database, { userId, organizationId }: Who, query: string) {
  const plain = (expr: string) => `translate(lower(${expr}), 'ąćęłńóśźż', 'acelnoszz')`;
  const pattern = `%${query.trim().replace(/[\\%_]/g, "\\$&")}%`;
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<ChatHit>(
      `select m.id, m.parent_id as "parentId", m.channel_id as "channelId", m.author_id as "authorId", m.body, m.created_at as "createdAt"
         from hub.chat_messages m join hub.chat_channels c on c.organization_id = m.organization_id and c.id = m.channel_id
        where m.organization_id = $1 and m.deleted_at is null and c.archived_at is null
          and (${plain("m.body")} like ${plain("$2")}
            or exists (select 1 from hub.chat_files f where f.organization_id = m.organization_id and f.message_id = m.id
                          and ${plain("f.name")} like ${plain("$2")}))
        order by m.created_at desc, m.id desc limit 40`,
      [organizationId, pattern],
    );
    return rows;
  });
}

// ───────────────────────── Файлы ─────────────────────────

export function saveFile(
  db: Database, { userId, organizationId }: Who, file: { name: string; mime: string; content: Uint8Array },
) {
  return asUser(db, userId, async (tx) => {
    // Загружены, но так и не отправлены.
    await tx.query(
      "delete from hub.chat_files where organization_id = $1 and message_id is null and created_at < now() - interval '1 day'",
      [organizationId],
    );
    return one<ChatFile>(
      tx,
      `insert into hub.chat_files (organization_id, name, mime, size, content) values ($1, $2, $3, $4, $5)
       returning id, name, mime, size`,
      [organizationId, file.name, file.mime, file.content.byteLength, file.content],
    );
  });
}

export function getFile(db: Database, { userId, organizationId }: Who, id: string) {
  return asUser(db, userId, (tx) =>
    one<{ name: string; mime: string; content: Uint8Array }>(
      tx,
      `select f.name, f.mime, f.content from hub.chat_files f
         left join hub.chat_messages m on m.organization_id = f.organization_id and m.id = f.message_id
        where f.organization_id = $1 and f.id = $2 and m.deleted_at is null`,
      [organizationId, id],
    ),
  );
}
