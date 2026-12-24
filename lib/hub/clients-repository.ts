import { asUser, one, type Database, type Queryable } from "../db/core.ts";
import {
  LINK_KINDS,
  type ClientContact,
  type ClientInput,
  type ClientLink,
  type ContactInput,
  type HubClient,
  type HubClientDetail,
} from "./clients.ts";
import { closeSteps, reopenSteps, stageFromSteps } from "./steps-repository.ts";

/** Запросы к клиентам Hub (только сервер, через RLS от имени пользователя). */
export type Who = { userId: string; organizationId: string };

const SELECT = `
  select c.id, c.name, c.about, c.owner_id as "ownerId", c.stage, c.stage_since as "stageSince",
         c.archived_at is not null as archived,
         coalesce((select json_agg(json_build_object('kind', l.kind, 'url', l.url, 'label', l.label))
                     from hub.client_links l
                    where l.organization_id = c.organization_id and l.client_id = c.id), '[]'::json) as links
    from hub.clients c`;

const sortLinks = <T extends HubClient>(client: T): T => ({
  ...client,
  links: [...client.links].sort((a, b) => LINK_KINDS.indexOf(a.kind) - LINK_KINDS.indexOf(b.kind)),
});

/** Все клиенты с архивом: сначала те, кто ещё идёт к запуску, внутри по алфавиту. */
export function listClients(db: Database, { userId, organizationId }: Who) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubClient>(
      `${SELECT} where c.organization_id = $1 order by c.stage = 7, lower(c.name), c.id`,
      [organizationId],
    );
    return rows.map(sortLinks);
  });
}

export function getClient(db: Database, { userId, organizationId }: Who, id: string) {
  return asUser(db, userId, async (tx): Promise<HubClientDetail | null> => {
    const client = await one<HubClient>(tx, `${SELECT} where c.organization_id = $1 and c.id = $2`, [organizationId, id]);
    if (!client) return null;
    const { rows: contacts } = await tx.query<ClientContact>(
      `select id, name, role, email, phone from hub.client_contacts
        where organization_id = $1 and client_id = $2 order by created_at, id`,
      [organizationId, id],
    );
    return { ...sortLinks(client), contacts };
  });
}

export function createClient(db: Database, { userId, organizationId }: Who, input: ClientInput, stage: number) {
  return asUser(db, userId, async (tx) => {
    const row = await one<{ id: string }>(
      tx,
      `insert into hub.clients (organization_id, name, about, owner_id, stage) values ($1, $2, $3, $4, $5) returning id`,
      [organizationId, input.name, input.about, input.ownerId, stage],
    );
    return row!.id;
  });
}

/** Все изменения ниже отвечают, нашлась ли строка: false = её уже нет (или она чужая). */
const changed = async (tx: Queryable, sql: string, params: unknown[]) => (await tx.query(sql, params)).rows.length > 0;

export function updateClient(db: Database, { userId, organizationId }: Who, id: string, input: ClientInput) {
  return asUser(db, userId, (tx) =>
    changed(
      tx,
      `update hub.clients set name = $3, about = $4, owner_id = $5
        where organization_id = $1 and id = $2 returning id`,
      [organizationId, id, input.name, input.about, input.ownerId],
    ),
  );
}

/**
 * Меняет этап, только если он всё ещё `from`: двое нажали одновременно → шаг не закроется дважды.
 * Шаги онбординга в задачах закрываются или открываются вместе с этапом. Отвечает, на каком этапе клиент
 * оказался (дальше `to`, если следующий шаг уже закрыли в задачах), или null, если этап уже другой.
 * since: вернуть прежнюю дату этапа при «Cofnij» (иначе отсчёт дней начался бы заново).
 */
export function setStage(db: Database, { userId, organizationId }: Who, id: string, from: number, to: number, since?: string) {
  return asUser(db, userId, async (tx): Promise<number | null> => {
    // Дата строкой: в Date потерялись бы микросекунды, а по ней ищем шаги, закрытые тем же нажатием.
    const before = await one<{ since: string }>(
      tx,
      `select stage_since::text as since from hub.clients
        where organization_id = $1 and id = $2 and stage = $3 for update`,
      [organizationId, id, from],
    );
    if (!before) return null;
    await tx.query(`update hub.clients set stage = $3 where organization_id = $1 and id = $2`, [organizationId, id, to]);
    if (to > from) await closeSteps(tx, organizationId, id, to);
    else await reopenSteps(tx, organizationId, id, from, to, since ? before.since : null);
    const stage = to > from ? await stageFromSteps(tx, organizationId, id) : to;
    if (since) {
      // Отдельным запросом: триггер ставит «сейчас» при каждой смене stage. least: дату из будущего не примет.
      await tx.query(
        `update hub.clients set stage_since = greatest(created_at, least(now(), $3::timestamptz))
          where organization_id = $1 and id = $2`,
        [organizationId, id, since],
      );
    }
    return stage;
  });
}

export function setArchived(db: Database, { userId, organizationId }: Who, id: string, archived: boolean) {
  return asUser(db, userId, (tx) =>
    changed(
      tx,
      `update hub.clients set archived_at = case when $3::boolean then now() end
        where organization_id = $1 and id = $2 returning id`,
      [organizationId, id, archived],
    ),
  );
}

/** contactId = null → новый контакт. */
export function saveContact(db: Database, { userId, organizationId }: Who, clientId: string, contactId: string | null, input: ContactInput) {
  const values = [organizationId, clientId, input.name, input.role, input.email, input.phone];
  return asUser(db, userId, (tx) =>
    contactId
      ? changed(
          tx,
          `update hub.client_contacts set name = $3, role = $4, email = $5, phone = $6
            where organization_id = $1 and client_id = $2 and id = $7 returning id`,
          [...values, contactId],
        )
      : changed(
          tx,
          `insert into hub.client_contacts (organization_id, client_id, name, role, email, phone)
           select organization_id, id, $3, $4, $5, $6 from hub.clients where organization_id = $1 and id = $2
           returning id`,
          values,
        ),
  );
}

export function deleteContact(db: Database, { userId, organizationId }: Who, clientId: string, contactId: string) {
  return asUser(db, userId, (tx) =>
    changed(
      tx,
      `delete from hub.client_contacts where organization_id = $1 and client_id = $2 and id = $3 returning id`,
      [organizationId, clientId, contactId],
    ),
  );
}

/** Заменяет весь набор ссылок клиента одним действием. */
export function saveLinks(db: Database, { userId, organizationId }: Who, clientId: string, links: ClientLink[]) {
  return asUser(db, userId, async (tx) => {
    const found = await changed(tx, `select id from hub.clients where organization_id = $1 and id = $2 for update`, [
      organizationId,
      clientId,
    ]);
    if (!found) return false;
    await tx.query(`delete from hub.client_links where organization_id = $1 and client_id = $2`, [organizationId, clientId]);
    for (const l of links) {
      await tx.query(
        `insert into hub.client_links (organization_id, client_id, kind, url, label) values ($1, $2, $3, $4, $5)`,
        [organizationId, clientId, l.kind, l.url, l.label],
      );
    }
    return true;
  });
}
