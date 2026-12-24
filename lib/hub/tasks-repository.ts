import { STEPS, type Step } from "./clients.ts";
import { lockStage, sinceFromSteps, stageFromSteps } from "./steps-repository.ts";
import { asUser, type Database, type Queryable } from "../db/core.ts";
import {
  commentSchema,
  newTaskSchema,
  taskPatchSchema,
  type HubTask,
  type NewTask,
  type TaskComment,
  type TaskEvent,
  type TaskPatch,
} from "./tasks.ts";

/** Запросы к задачам Hub (только сервер, через RLS от имени пользователя). */
const SELECT = `select t.id, t.client_id as "clientId", c.name as "clientName", t.parent_id as "parentId",
    t.title, t.description, t.status, t.priority, t.due_on as "dueOn", t.assignee_id as "assigneeId",
    t.step_key as "stepKey", t.source_thread_id as "sourceThreadId", t.position,
    (select '/czat?k=' || m.channel_id || '&m=' || m.id
       from hub.chat_tasks x join hub.chat_messages m on m.organization_id = x.organization_id and m.id = x.message_id
      where x.organization_id = t.organization_id and x.task_id = t.id and m.deleted_at is null limit 1) as "sourceChat",
    t.created_at as "createdAt", t.done_at as "doneAt",
    (select count(*)::int from hub.task_comments m
      where m.organization_id = t.organization_id and m.task_id = t.id) as "commentCount"
  from hub.tasks t
  left join hub.clients c on c.organization_id = t.organization_id and c.id = t.client_id`;

async function readTask(tx: Queryable, organizationId: string, id: string) {
  const { rows } = await tx.query<HubTask>(`${SELECT} where t.organization_id = $1 and t.id = $2`, [
    organizationId,
    id,
  ]);
  return rows[0] ?? null;
}

/**
 * Всё для страницы «Zadania»: открытые задачи и закрытые за последние 30 дней, вместе с подзадачами
 * (подзадача идёт за своей задачей, даже если сама закрыта давно). openId: задача из ссылки попадает
 * в список целиком, даже если закрыта давно.
 */
export function listBoardTasks(db: Database, userId: string, organizationId: string, openId: string | null = null) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubTask>(
      `${SELECT}
        left join hub.tasks p on p.organization_id = t.organization_id and p.id = t.parent_id
        where t.organization_id = $1
          and (coalesce(p.status, t.status) <> 'done' or coalesce(p.done_at, t.done_at) > now() - interval '30 days'
            or coalesce(p.id, t.id) = (select coalesce(o.parent_id, o.id) from hub.tasks o
                                        where o.organization_id = $1 and o.id = $2::uuid))
        order by t.position, t.created_at, t.id`,
      [organizationId, openId],
    );
    return rows;
  });
}

/** Открытые задачи верхнего уровня (панель клиента, «Dziś»): сначала срочные, потом по сроку. */
export function listOpenTasks(
  db: Database,
  userId: string,
  organizationId: string,
  filter: { clientId?: string; assigneeId?: string } = {},
) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubTask>(
      `${SELECT}
        where t.organization_id = $1 and t.status <> 'done' and t.parent_id is null
          and ($2::uuid is null or t.client_id = $2) and ($3::uuid is null or t.assignee_id = $3)
        order by (t.priority = 'high') desc, t.due_on nulls last, t.position, t.created_at`,
      [organizationId, filter.clientId ?? null, filter.assigneeId ?? null],
    );
    return rows;
  });
}

export function getTask(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, (tx) => readTask(tx, organizationId, id));
}

export function createTask(db: Database, userId: string, organizationId: string, input: NewTask) {
  const v = newTaskSchema.parse(input);
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `insert into hub.tasks (organization_id, client_id, parent_id, title, description, status, priority,
                              due_on, assignee_id, source_thread_id, id, position)
       values ($1, $2, $3::uuid, $4, $5, $6, $7, $8, $9, $10, coalesce($11::uuid, gen_random_uuid()),
               (select coalesce(max(position), 0) + 1 from hub.tasks
                 where organization_id = $1 and parent_id is not distinct from $3::uuid))
       returning id`,
      [
        organizationId,
        v.clientId,
        v.parentId,
        v.title,
        v.description,
        v.status,
        v.priority,
        v.dueOn,
        v.assigneeId,
        v.sourceThreadId,
        v.id ?? null,
      ],
    );
    return (await readTask(tx, organizationId, rows[0].id))!;
  });
}

const COLUMNS: Record<keyof TaskPatch, string> = {
  title: "title",
  description: "description",
  clientId: "client_id",
  assigneeId: "assignee_id",
  dueOn: "due_on",
  status: "status",
  priority: "priority",
};

/**
 * Меняет только переданные поля: правки двух партнёров в разных полях не затирают друг друга.
 * Закрыли или открыли шаг онбординга → этап клиента пересчитан в той же транзакции.
 */
export function updateTask(db: Database, userId: string, organizationId: string, id: string, patch: TaskPatch) {
  const entries = Object.entries(taskPatchSchema.parse(patch)).filter(([, v]) => v !== undefined);
  return asUser(db, userId, async (tx) => {
    const set = entries.map(([key], i) => `${COLUMNS[key as keyof TaskPatch]} = $${i + 3}`).join(", ");
    const step = "status" in patch ? await readTask(tx, organizationId, id) : null;
    const clientId = step?.stepKey ? step.clientId : null;
    const before = clientId ? await lockStage(tx, organizationId, clientId) : null;
    if (set) {
      await tx.query(`update hub.tasks set ${set} where organization_id = $1 and id = $2`, [
        organizationId,
        id,
        ...entries.map(([, v]) => v),
      ]);
    }
    if (clientId && (await stageFromSteps(tx, organizationId, clientId)) < before!) {
      await sinceFromSteps(tx, organizationId, clientId);
    }
    return readTask(tx, organizationId, id);
  });
}

/** Удаляет задачу вместе с подзадачами и комментариями. */
export function deleteTask(db: Database, userId: string, organizationId: string, id: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query("delete from hub.tasks where organization_id = $1 and id = $2 returning id", [
      organizationId,
      id,
    ]);
    return rows.length > 0;
  });
}

/** Комментарии и история одной задачи, по времени. */
export function getTaskFeed(db: Database, userId: string, organizationId: string, taskId: string) {
  return asUser(db, userId, async (tx) => {
    const comments = await tx.query<TaskComment>(
      `select id, author_id as "authorId", body, created_at as "createdAt" from hub.task_comments
        where organization_id = $1 and task_id = $2 order by created_at, id`,
      [organizationId, taskId],
    );
    const events = await tx.query<TaskEvent>(
      `select id, actor_id as "actorId", kind, old_value as "oldValue", new_value as "newValue",
              created_at as "createdAt"
         from hub.task_events where organization_id = $1 and task_id = $2 order by created_at, id`,
      [organizationId, taskId],
    );
    return { comments: comments.rows, events: events.rows };
  });
}

export function addTaskComment(
  db: Database,
  userId: string,
  organizationId: string,
  taskId: string,
  body: string,
) {
  const text = commentSchema.parse(body);
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<TaskComment>(
      `insert into hub.task_comments (organization_id, task_id, body) values ($1, $2, $3)
       returning id, author_id as "authorId", body, created_at as "createdAt"`,
      [organizationId, taskId, text],
    );
    return rows[0];
  });
}

/**
 * Онбординг клиента: одна задача с семью подзадачами-шагами пути до запуска рекламы. Повторный запуск
 * не создаёт второй онбординг, а добавляет недостающие шаги. Этапы,
 * которые клиент уже прошёл (clients.stage), создаются закрытыми. Названия приходят снаружи (messages/pl.json).
 */
export function createOnboarding(
  db: Database,
  userId: string,
  organizationId: string,
  input: { clientId: string; assigneeId?: string | null; title: string; steps: Record<Step, string> },
) {
  return asUser(db, userId, async (tx) => {
    const existing = await tx.query<{ parentId: string | null }>(
      `select parent_id as "parentId" from hub.tasks
        where organization_id = $1 and client_id = $2 and step_key is not null and parent_id is not null limit 1`,
      [organizationId, input.clientId],
    );
    const parentId =
      existing.rows[0]?.parentId ??
      (
        await tx.query<{ id: string }>(
          `insert into hub.tasks (organization_id, client_id, assignee_id, title) values ($1, $2, $3, $4) returning id`,
          [organizationId, input.clientId, input.assigneeId ?? null, input.title],
        )
      ).rows[0].id;
    await tx.query(
      `insert into hub.tasks (organization_id, client_id, parent_id, assignee_id, step_key, title, position, status, done_at)
       select $1::uuid, $2::uuid, $3::uuid, $4::uuid, s.key, s.title, s.n::int,
              case when s.n <= c.stage then 'done' else 'todo' end,
              case when s.n <= c.stage then c.stage_since end
         from unnest($5::text[], $6::text[]) with ordinality as s (key, title, n)
         join hub.clients c on c.organization_id = $1::uuid and c.id = $2::uuid
       on conflict (organization_id, client_id, step_key) where step_key is not null do nothing`,
      [
        organizationId,
        input.clientId,
        parentId,
        input.assigneeId ?? null,
        [...STEPS],
        STEPS.map((k) => input.steps[k]),
      ],
    );
    return (await readTask(tx, organizationId, parentId))!;
  });
}

export type ClientOption = { id: string; name: string };

/** Клиенты для выбора и фильтра: без архивных, но с теми, у кого ещё есть открытые задачи. */
export function listTaskClients(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<ClientOption>(
      `select c.id, c.name from hub.clients c
        where c.organization_id = $1
          and (c.archived_at is null or exists (
            select 1 from hub.tasks t
             where t.organization_id = c.organization_id and t.client_id = c.id and t.status <> 'done'))
        order by lower(c.name)`,
      [organizationId],
    );
    return rows;
  });
}
