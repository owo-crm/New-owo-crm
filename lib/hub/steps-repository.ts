import type { Queryable } from "../db/core.ts";
import { STEPS } from "./clients.ts";

/**
 * Связь этапа клиента (hub.clients.stage) с шагами онбординга (hub.tasks.step_key), решение 080.
 * Этап = сколько шагов закрыто подряд с начала пути. Шаг, закрытый раньше времени, ждёт предыдущих.
 * Кто меняет шаги, сначала блокирует клиента (lockStage): двое закрывают разные шаги сразу → оба посчитаны.
 */
const PATH = `unnest($3::text[]) with ordinality as s (key, n)`;

export async function lockStage(tx: Queryable, organizationId: string, clientId: string) {
  const { rows } = await tx.query<{ stage: number }>(
    `select stage from hub.clients where organization_id = $1 and id = $2 for update`,
    [organizationId, clientId],
  );
  return rows[0]?.stage ?? null;
}

/** Считает этап по шагам и записывает, если он другой. Удалённый шаг закрыт, только если этап его уже прошёл. */
export async function stageFromSteps(tx: Queryable, organizationId: string, clientId: string) {
  const { rows } = await tx.query<{ stage: number }>(
    `with next as (
       select coalesce(min(s.n) filter (where t.status <> 'done' or (t.id is null and s.n > c.stage)) - 1, ${STEPS.length})::int as stage
         from hub.clients c
         cross join ${PATH}
         left join hub.tasks t on t.organization_id = c.organization_id and t.client_id = c.id and t.step_key = s.key
        where c.organization_id = $1 and c.id = $2
     ), moved as (
       update hub.clients c set stage = next.stage from next
        where c.organization_id = $1 and c.id = $2 and c.stage <> next.stage
     )
     select stage from next`,
    [organizationId, clientId, [...STEPS]],
  );
  return rows[0].stage;
}

/** Шаг открыли заново: клиент снова ждёт его с того дня, как закрыли предыдущий, а не с сегодня. */
export async function sinceFromSteps(tx: Queryable, organizationId: string, clientId: string) {
  await tx.query(
    `update hub.clients c
        set stage_since = coalesce(
          (select max(t.done_at) from ${PATH}
             join hub.tasks t on t.organization_id = $1 and t.client_id = $2 and t.step_key = s.key
            where s.n <= c.stage), c.created_at)
      where c.organization_id = $1 and c.id = $2`,
    [organizationId, clientId, [...STEPS]],
  );
}

/** Этап дошёл до `to`: его шаги закрываются. */
export async function closeSteps(tx: Queryable, organizationId: string, clientId: string, to: number) {
  await tx.query(
    `update hub.tasks t set status = 'done' from ${PATH}
      where t.organization_id = $1 and t.client_id = $2 and t.step_key = s.key and s.n <= $4 and t.status <> 'done'`,
    [organizationId, clientId, [...STEPS], to],
  );
}

/** Этап вернулся с `from` на `to`. closedAt: открыть только шаги, закрытые в этот миг («Cofnij»). */
export async function reopenSteps(
  tx: Queryable,
  organizationId: string,
  clientId: string,
  from: number,
  to: number,
  closedAt: string | null,
) {
  await tx.query(
    `update hub.tasks t set status = 'todo' from ${PATH}
      where t.organization_id = $1 and t.client_id = $2 and t.step_key = s.key and s.n > $4 and s.n <= $5
        and t.status = 'done' and ($6::text is null or t.done_at = $6::text::timestamptz)`,
    [organizationId, clientId, [...STEPS], to, from, closedAt],
  );
}
