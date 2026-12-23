import { asService, one, type Database } from "../../db/core.ts";
import { decryptSecret, encryptSecret } from "../../mail/secret.ts";
import {
  accountAddresses, exchangeCode, isRegion, mainFolder, ownAddresses, refreshAccess, revoke, zohoApi, ZohoError, type Env, type Fetch, type Region,
} from "./zoho.ts";

/** Подключение ящиков к Zoho (только сервер). Токены читаются и пишутся в обход RLS, наружу не отдаются. */
export type Connection = {
  id: string; organizationId: string; accountId: string; userId: string | null; region: Region; inboxId: string; sentId: string;
  importSince: string; backfilled: boolean; failures: number;
};
/** Личный ящик человека, подключённый им самим. */
export const OWN_ZOHO_BOX = (user: string) => `o.kind = 'personal' and o.provider = 'zoho' and o.connected_by = ${user}`;
const COLUMNS = `id, organization_id as "organizationId", account_id as "accountId", connected_by as "userId", region, inbox_id as "inboxId", sent_id as "sentId",
  import_since as "importSince", backfilled, failures`;

export type ConnectOutcome =
  | { status: "ok"; login: string }
  /** Вошли в Zoho не тем аккаунтом: нужного адреса в нём нет. */
  | { status: "mismatch"; login: string }
  | { status: "forbidden" };

/** Личный ящик подключает только его владелец, общий любой партнёр. */
export async function connectableBox(db: Database, organizationId: string, email: string, boxId: string) {
  return one<{ address: string }>(
    db,
    `select address from hub.mail_boxes where organization_id = $1 and id = $2
       and (kind = 'shared' or (kind = 'personal' and address = $3))`,
    [organizationId, boxId, email],
  );
}

export async function connectZoho(
  db: Database, env: Env,
  input: { organizationId: string; userId: string; email: string; boxId: string; code: string; region: Region; redirectUri: string },
  request: Fetch = fetch,
): Promise<ConnectOutcome> {
  const box = await connectableBox(db, input.organizationId, input.email, input.boxId);
  if (!box) return { status: "forbidden" };
  const token = await exchangeCode(env, input.region, input.code, input.redirectUri, request);
  if (!token.refresh) throw new ZohoError("rejected", "no_refresh_token");
  const refresh = token.refresh;
  const api = zohoApi(input.region, async () => token.access, request);
  const accounts = await api.accounts();
  const account = accounts.find((a) => accountAddresses(a).includes(box.address));
  if (!account) {
    await revoke(input.region, refresh, request).catch(() => {});
    return { status: "mismatch", login: accounts[0]?.primaryEmailAddress ?? "" };
  }
  const folders = await api.folders(account.accountId);
  const inbox = mainFolder(folders, "Inbox");
  const sent = mainFolder(folders, "Sent");
  if (!inbox || !sent) throw new ZohoError("rejected", "no_folders");
  const login = account.primaryEmailAddress.toLowerCase() || box.address;

  await asService(db, async (tx) => {
    const { id } = (await one<{ id: string }>(
      tx,
      `insert into hub.mail_connections
         (organization_id, account_id, login, region, refresh_token_enc, access_token_enc, access_expires_at, inbox_id, sent_id, connected_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       on conflict (organization_id, account_id) do update
         set login = excluded.login, region = excluded.region, refresh_token_enc = excluded.refresh_token_enc,
             access_token_enc = excluded.access_token_enc, access_expires_at = excluded.access_expires_at,
             inbox_id = excluded.inbox_id, sent_id = excluded.sent_id, connected_by = excluded.connected_by,
             failures = 0, next_sync_at = now()
       returning id`,
      [
        input.organizationId, account.accountId, login, input.region, encryptSecret(refresh), encryptSecret(token.access),
        token.expiresAt.toISOString(), inbox, sent, input.userId,
      ],
    ))!;
    // Вместе с нужным ящиком подключаются и другие адреса этого входа, если ими ещё никто не управляет.
    await tx.query(
      `update hub.mail_boxes b set provider = 'zoho', connection_id = $2, connected_by = $3, problem = '', synced_at = null
        where b.organization_id = $1 and (b.id = $4 or (b.address = any($5::text[]) and
          ((b.kind = 'shared' and (b.provider <> 'zoho' or b.connection_id = $2)) or (b.kind = 'personal' and b.address = $6))))`,
      [input.organizationId, id, input.userId, input.boxId, ownAddresses(account), input.email],
    );
    await dropUnused(tx, input.organizationId);
    await refreshGroups(tx, input.organizationId);
  });
  return { status: "ok", login };
}

/**
 * Общий адрес без своего входа (группа Zoho) работает через ящики участников: пока подключён хоть один ящик,
 * письма группы собираются оттуда.
 */
const refreshGroups = (tx: Pick<Database, "query">, organizationId: string) =>
  tx.query(
    `update hub.mail_boxes b
        set provider = case when c.any then 'group' else 'none' end, synced_at = case when c.any then b.synced_at end
       from (select exists (select 1 from hub.mail_connections where organization_id = $1) as any) c
      where b.organization_id = $1 and b.kind = 'shared' and b.provider in ('none', 'group')`,
    [organizationId],
  );

const dropUnused = (tx: Pick<Database, "query">, organizationId: string) =>
  tx.query(
    `delete from hub.mail_connections c where c.organization_id = $1
       and not exists (select 1 from hub.mail_boxes b where b.organization_id = $1 and b.connection_id = c.id)`,
    [organizationId],
  );

/** Отключить ящик может тот, кто его подключил. Загруженные письма остаются. */
export async function disconnectBox(
  db: Database, input: { organizationId: string; userId: string; boxId: string }, request: Fetch = fetch,
) {
  const gone = await asService(db, async (tx) => {
    const box = await one<{ connectionId: string }>(
      tx,
      `select connection_id as "connectionId" from hub.mail_boxes
        where organization_id = $1 and id = $2 and provider = 'zoho' and connected_by = $3 for update`,
      [input.organizationId, input.boxId, input.userId],
    );
    if (!box) return null;
    await tx.query(
      `update hub.mail_boxes set provider = 'none', connection_id = null, connected_by = null, problem = '', synced_at = null
        where organization_id = $1 and id = $2`,
      [input.organizationId, input.boxId],
    );
    // Письма, ждавшие отправки из этого ящика, возвращаются в черновики: сами они уже не уйдут.
    await tx.query(
      `update hub.mail_messages m set status = 'draft', scheduled_at = null, send_error = 'auth'
         from hub.mail_boxes b
        where m.organization_id = $1 and b.organization_id = $1 and b.id = $2 and (m.from_email = b.address or (b.kind = 'personal' and m.author_id = $3 and exists
               (select 1 from hub.mail_boxes g where g.organization_id = $1 and g.provider = 'group' and g.address = m.from_email)))
          and m.status = 'scheduled' and m.sending_at is null`,
      [input.organizationId, input.boxId, input.userId],
    );
    const connection = await one<{ region: string; token: string }>(
      tx,
      `select region, refresh_token_enc as token from hub.mail_connections c where organization_id = $1 and id = $2
         and not exists (select 1 from hub.mail_boxes b where b.organization_id = $1 and b.connection_id = c.id)`,
      [input.organizationId, box.connectionId],
    );
    await dropUnused(tx, input.organizationId);
    await refreshGroups(tx, input.organizationId);
    return { connection };
  });
  if (!gone) return false;
  const last = gone.connection;
  if (last && isRegion(last.region)) {
    const region = last.region;
    // Доступ отзываем и на стороне Zoho. Не вышло: у нас токена уже нет, убрать его можно в аккаунте Zoho.
    await Promise.resolve().then(() => revoke(region, decryptSecret(last.token), request)).catch(() => {});
  }
  return true;
}

/** Берёт подключение в работу на пять минут: второй процесс его не возьмёт. */
export const claimConnection = (db: Database) =>
  one<Connection>(
    db,
    `update hub.mail_connections set next_sync_at = now() + interval '5 minutes'
      where id = (select id from hub.mail_connections where next_sync_at <= now() order by next_sync_at limit 1 for update skip locked)
      returning ${COLUMNS}`,
  );

/** Через что отправлять. От имени группы пишет каждый через свой ящик: у группы входа нет. */
export const connectionOfBox = (db: Database, organizationId: string, address: string, authorId: string | null) =>
  one<Connection>(
    db,
    `select ${COLUMNS} from hub.mail_connections c where organization_id = $1 and id =
       (select case b.provider when 'zoho' then b.connection_id when 'group' then
                 (select o.connection_id from hub.mail_boxes o where o.organization_id = $1 and ${OWN_ZOHO_BOX("$3")} limit 1) end
          from hub.mail_boxes b where b.organization_id = $1 and b.address = $2)`,
    [organizationId, address, authorId],
  );

/** Запросы от имени подключения. Токен живёт час: берём сохранённый, обновляем за минуту до конца. */
export function apiFor(db: Database, env: Env, connection: Pick<Connection, "id" | "region">, request: Fetch = fetch) {
  let current: string | null = null;
  return zohoApi(connection.region, async (fresh) => {
    if (current && !fresh) return current;
    const row = await one<{ refresh: string; access: string | null; valid: boolean }>(
      db,
      `select refresh_token_enc as refresh, access_token_enc as access,
              coalesce(access_expires_at > now() + interval '1 minute', false) as valid
         from hub.mail_connections where id = $1`,
      [connection.id],
    );
    if (!row) throw new ZohoError("auth", "disconnected");
    if (!fresh && row.valid && row.access) return (current = decryptSecret(row.access));
    let token;
    try {
      token = await refreshAccess(env, connection.region, decryptSecret(row.refresh), request);
    } catch (error) {
      // Нет ответа на обновление токена: само письмо ещё точно не отправлялось.
      if (error instanceof ZohoError && error.kind === "unknown") throw new ZohoError("limit", "token");
      throw error;
    }
    await db.query("update hub.mail_connections set access_token_enc = $2, access_expires_at = $3 where id = $1", [
      connection.id, encryptSecret(token.access), token.expiresAt.toISOString(),
    ]);
    return (current = token.access);
  }, request);
}
