import "server-only";
import { withOrg } from "@/lib/db/user";
import { avatarUrl } from "@/lib/avatars/image";
import type { TaskRow, TaskAction } from "./logic";

const SELECT = `
  select t.id, t.lead_id, l.client_name as lead_name, t.title, t.due_at, t.done_at, t.assigned_to,
         coalesce(nullif(m.display_name,''), nullif(p.full_name,'')) as assignee_name,
         t.stage_key, t.required, t.auto_action, t.parent_id,
         (select count(*)::int from public.task_comments c where c.organization_id = t.organization_id and c.task_id = t.id) as comment_count
    from public.lead_tasks t
    join public.leads l on l.organization_id = t.organization_id and l.id = t.lead_id and l.deleted_at is null
    left join public.memberships m on m.organization_id = t.organization_id and m.user_id = t.assigned_to
    left join public.profiles p on p.user_id = t.assigned_to`;

/** Все задачи одного лида (открытые и закрытые) — для карточки «Droga». */
export function getLeadTasks(leadId: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<TaskRow>(
      `${SELECT} where t.organization_id = $1 and t.lead_id = $2 order by t.done_at nulls first, t.due_at`,
      [organization.id, leadId],
    );
    return rows;
  });
}

/** Открытые задачи всей команды — для календаря-списка. */
export function getOpenTasks() {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<TaskRow>(
      `${SELECT} where t.organization_id = $1 and t.done_at is null order by t.due_at limit 500`,
      [organization.id],
    );
    return rows;
  });
}

export type StageTemplate = {
  id: string;
  stage_key: string;
  title: string;
  assignee_user_id: string | null;
  due_days: number;
  auto_action: TaskAction | null;
  required: boolean;
  position: number;
};

export function getStageTemplates() {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<StageTemplate>(
      `select id, stage_key, title, assignee_user_id, due_days, auto_action, required, position
         from public.stage_task_templates where organization_id = $1 order by stage_key, position, created_at`,
      [organization.id],
    );
    return rows;
  });
}

/** Кто может быть исполнителем: участники кабинета (обслуживающие аккаунты — нет). */
export function getAssignees() {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<{
      user_id: string;
      name: string | null;
      login: string;
      avatar_version: number | null;
    }>(
      `select t.user_id, t.name, t.login,
              (select extract(epoch from a.updated_at)::int from public.profile_avatars a where a.user_id = t.user_id) as avatar_version
         from public.team_members($1) t where not t.is_service order by coalesce(t.name, t.login)`,
      [organization.id],
    );
    return rows.map((r) => ({
      id: r.user_id,
      name: r.name || r.login,
      avatar: avatarUrl("u", r.user_id, r.avatar_version),
    }));
  });
}

export type TaskComment = {
  id: string;
  task_id: string;
  author: string;
  body: string;
  created_at: string;
};

/** Комментарии к задачам лида (для раскрытой задачи). */
export function getLeadComments(leadId: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<TaskComment>(
      `select c.id, c.task_id, c.body, c.created_at,
              coalesce(nullif(m.display_name,''), nullif(p.full_name,''), 'OWO') as author
         from public.task_comments c
         join public.lead_tasks t on t.organization_id = c.organization_id and t.id = c.task_id
         left join public.memberships m on m.organization_id = c.organization_id and m.user_id = c.author_user_id
         left join public.profiles p on p.user_id = c.author_user_id
        where c.organization_id = $1 and t.lead_id = $2 order by c.created_at`,
      [organization.id, leadId],
    );
    return rows;
  });
}

/** Комментарии ко всем открытым задачам (списки «Zadania» и «Kalendarz»). */
export function getOpenComments() {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<TaskComment>(
      `select c.id, c.task_id, c.body, c.created_at,
              coalesce(nullif(m.display_name,''), nullif(p.full_name,''), 'OWO') as author
         from public.task_comments c
         join public.lead_tasks t on t.organization_id = c.organization_id and t.id = c.task_id and t.done_at is null
         left join public.memberships m on m.organization_id = c.organization_id and m.user_id = c.author_user_id
         left join public.profiles p on p.user_id = c.author_user_id
        where c.organization_id = $1 order by c.created_at limit 500`,
      [organization.id],
    );
    return rows;
  });
}
