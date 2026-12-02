"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withOrg } from "@/lib/db/user";
import { one, sqlState } from "@/lib/db";
import { isCabinetUi } from "@/lib/presets";
import { t } from "@/lib/i18n";
import { TASK_ACTIONS, taskToTick, type TaskRow } from "./logic";

export type TaskResult = { error?: string; ticked?: string | null };

const uuid = z.uuid();
const iso = z.string().refine((v) => !Number.isNaN(Date.parse(v)));

function refresh(leadId?: string) {
  revalidatePath("/", "layout");
  revalidatePath("/kalendarz");
  if (leadId) revalidatePath(`/leady/${leadId}`);
}

/** Выполняет fn только в кабинете агентства; любую ошибку превращает в понятное сообщение. */
async function run<T extends TaskResult>(
  fn: Parameters<typeof withOrg<T>>[0],
  leadId?: string,
): Promise<T | TaskResult> {
  try {
    const result = await withOrg(async (tx, ctx) => {
      if (!isCabinetUi(ctx.organization.industryPreset)) throw new Error("agency_only");
      return fn(tx, ctx);
    });
    refresh(leadId);
    return result;
  } catch (error) {
    const state = sqlState(error);
    return { error: t(state === "23503" ? "tasks.errorInUse" : "tasks.error") };
  }
}

const OPEN_SQL = `select t.id, t.lead_id, '' as lead_name, t.title, t.due_at, t.done_at, t.assigned_to,
    null as assignee_name, t.stage_key, t.required, t.auto_action, t.parent_id, 0 as comment_count
  from public.lead_tasks t where t.organization_id=$1 and t.lead_id=$2 and t.done_at is null`;

export async function addTask(input: {
  leadId: string;
  title: string;
  assignee: string | null;
  dueAt: string;
  required?: boolean;
  parentId?: string | null;
}): Promise<TaskResult> {
  const p = z
    .object({
      leadId: uuid,
      title: z.string().trim().min(1).max(300),
      assignee: uuid.nullable(),
      dueAt: iso,
      required: z.boolean().optional(),
      parentId: uuid.nullable().optional(),
    })
    .safeParse(input);
  if (!p.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization, user }) => {
    const lead = await one<{ stage_key: string }>(
      tx,
      "select stage_key from public.leads where organization_id=$1 and id=$2 and deleted_at is null",
      [organization.id, p.data.leadId],
    );
    if (!lead) throw new Error("not_found");
    await tx.query(
      `insert into public.lead_tasks (organization_id, lead_id, title, due_at, assigned_to, stage_key, required, created_by, parent_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        organization.id,
        p.data.leadId,
        p.data.title,
        p.data.dueAt,
        p.data.assignee,
        lead.stage_key,
        p.data.required ?? false,
        user.id,
        p.data.parentId ?? null,
      ],
    );
    return {};
  }, p.data.leadId);
}

export async function setTaskDone(id: string, done: boolean): Promise<TaskResult> {
  if (!uuid.safeParse(id).success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization, user }) => {
    // Блокируем запись задачи, чтобы проверка подзадач и изменение шли без гонок.
    const cur = await one<{ parent_id: string | null }>(
      tx,
      "select parent_id from public.lead_tasks where organization_id=$1 and id=$2 for update",
      [organization.id, id],
    );
    if (!cur) return {};
    if (done) {
      const open = await one<{ n: number }>(
        tx,
        "select count(*)::int as n from public.lead_tasks where organization_id=$1 and parent_id=$2 and done_at is null",
        [organization.id, id],
      );
      if ((open?.n ?? 0) > 0) return { error: t("tasks.openSubtasks") };
    } else if (cur.parent_id) {
      // Подзадачу открыли снова: родитель тоже снова открыт.
      await tx.query(
        "update public.lead_tasks set done_at=null where organization_id=$1 and id=$2",
        [organization.id, cur.parent_id],
      );
    }
    const row = await one<{ lead_id: string; title: string }>(
      tx,
      `update public.lead_tasks set done_at = case when $3 then now() else null end
        where organization_id=$1 and id=$2 returning lead_id, title`,
      [organization.id, id, done],
    );
    if (row && done)
      await tx.query(
        "insert into public.lead_events (organization_id, lead_id, type, actor_user_id, payload) values ($1,$2,'task_done',$3,$4)",
        [organization.id, row.lead_id, user.id, { text: row.title }],
      );
    return {};
  });
}

export async function setTaskAssignee(id: string, assignee: string | null): Promise<TaskResult> {
  if (!uuid.safeParse(id).success || (assignee !== null && !uuid.safeParse(assignee).success))
    return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query(
      "update public.lead_tasks set assigned_to=$3 where organization_id=$1 and id=$2",
      [organization.id, id, assignee],
    );
    return {};
  });
}

export async function setTaskDue(id: string, dueAt: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success || !iso.safeParse(dueAt).success)
    return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("update public.lead_tasks set due_at=$3 where organization_id=$1 and id=$2", [
      organization.id,
      id,
      dueAt,
    ]);
    return {};
  });
}

const actionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("call"),
    result: z.enum(["reached", "no_answer"]),
    text: z.string().max(2000).default(""),
  }),
  z.object({
    kind: z.literal("meeting"),
    title: z.string().trim().min(1).max(200),
    at: iso,
    text: z.string().max(2000).default(""),
  }),
  z.object({
    kind: z.literal("message"),
    channel: z.enum(["email", "sms", "chat"]),
    text: z.string().max(2000).default(""),
  }),
  z.object({ kind: z.literal("note"), text: z.string().trim().min(1).max(5000) }),
  z.object({ kind: z.literal("reminder"), title: z.string().trim().min(1).max(300), at: iso }),
]);
export type LeadAction = z.input<typeof actionSchema>;

/**
 * Действие по клиенту из кнопки «+»: запись в историю, при необходимости новое задание
 * (встреча, напоминание, «oddzwonić») и автоматическое закрытие подходящей задачи этапа.
 */
export async function logLeadAction(leadId: string, input: LeadAction): Promise<TaskResult> {
  const p = actionSchema.safeParse(input);
  if (!uuid.safeParse(leadId).success || !p.success) return { error: t("tasks.invalid") };
  const a = p.data;
  return run(async (tx, { organization, user }) => {
    const lead = await one<{ stage_key: string }>(
      tx,
      "select stage_key from public.leads where organization_id=$1 and id=$2 and deleted_at is null",
      [organization.id, leadId],
    );
    if (!lead) throw new Error("not_found");
    const event = (type: string, payload: Record<string, unknown>) =>
      tx.query(
        "insert into public.lead_events (organization_id, lead_id, type, actor_user_id, payload) values ($1,$2,$3,$4,$5)",
        [organization.id, leadId, type, user.id, payload],
      );
    const addTaskRow = (title: string, due: string) =>
      tx.query(
        `insert into public.lead_tasks (organization_id, lead_id, title, due_at, assigned_to, stage_key, created_by)
         values ($1,$2,$3,$4,$5,$6,$5)`,
        [organization.id, leadId, title, due, user.id, lead.stage_key],
      );
    let tick: (typeof TASK_ACTIONS)[number] | null = null;
    let result: string | undefined;
    switch (a.kind) {
      case "call":
        await event("call", { result: a.result, text: a.text });
        tick = "call";
        result = a.result;
        // «Не odebrał»: zadanie zostaje, a na jutro dochodzi przypomnienie o ponowieniu.
        if (a.result === "no_answer") {
          const { dueInDays } = await import("./logic");
          await addTaskRow(t("tasks.callBack"), dueInDays(1));
        }
        break;
      case "meeting":
        await event("meeting", { title: a.title, at: a.at, text: a.text });
        await addTaskRow(`${t("tasks.meetingPrefix")}: ${a.title}`, a.at);
        tick = "meeting";
        break;
      case "message":
        await event("message", { channel: a.channel, text: a.text });
        tick = "message";
        break;
      case "note":
        await event("note", { text: a.text });
        tick = "note";
        break;
      case "reminder":
        await event("reminder", { text: a.title, at: a.at });
        await addTaskRow(a.title, a.at);
        break;
    }
    let ticked: string | null = null;
    if (tick) {
      const { rows } = await tx.query<TaskRow>(OPEN_SQL, [organization.id, leadId]);
      const task = taskToTick(rows, tick, result);
      if (task) {
        await tx.query(
          "update public.lead_tasks set done_at=now() where organization_id=$1 and id=$2",
          [organization.id, task.id],
        );
        ticked = task.id;
      }
    }
    return { ticked };
  }, leadId);
}

// ───────── Konfiguracja: szablony zadań i etapy (owner/admin — pilnuje RLS i funkcje SQL) ─────────
const templateSchema = z.object({
  stageKey: z.string().regex(/^[a-z][a-z0-9_]{0,49}$/),
  title: z.string().trim().min(1).max(200),
  assignee: uuid.nullable(),
  dueDays: z.number().int().min(0).max(365),
  autoAction: z.enum(TASK_ACTIONS).nullable(),
  required: z.boolean(),
});
export type TemplateInput = z.input<typeof templateSchema>;

export async function addTemplate(input: TemplateInput): Promise<TaskResult> {
  const p = templateSchema.safeParse(input);
  if (!p.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query(
      `insert into public.stage_task_templates (organization_id, stage_key, title, assignee_user_id, due_days, auto_action, required, position)
       values ($1,$2,$3,$4,$5,$6,$7, coalesce((select max(position)+1 from public.stage_task_templates where organization_id=$1 and stage_key=$2),0))`,
      [
        organization.id,
        p.data.stageKey,
        p.data.title,
        p.data.assignee,
        p.data.dueDays,
        p.data.autoAction,
        p.data.required,
      ],
    );
    return {};
  });
}

export async function updateTemplate(
  id: string,
  input: Omit<TemplateInput, "stageKey">,
): Promise<TaskResult> {
  const p = templateSchema.omit({ stageKey: true }).safeParse(input);
  if (!uuid.safeParse(id).success || !p.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query(
      `update public.stage_task_templates set title=$3, assignee_user_id=$4, due_days=$5, auto_action=$6, required=$7
        where organization_id=$1 and id=$2`,
      [
        organization.id,
        id,
        p.data.title,
        p.data.assignee,
        p.data.dueDays,
        p.data.autoAction,
        p.data.required,
      ],
    );
    return {};
  });
}

export async function deleteTemplate(id: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("delete from public.stage_task_templates where organization_id=$1 and id=$2", [
      organization.id,
      id,
    ]);
    return {};
  });
}

export async function addStage(label: string): Promise<TaskResult> {
  const p = z.string().trim().min(1).max(100).safeParse(label);
  if (!p.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("select public.agency_stage_add($1,$2)", [organization.id, p.data]);
    return {};
  });
}

export async function deleteStage(key: string): Promise<TaskResult> {
  if (!/^[a-z][a-z0-9_]{0,49}$/.test(key)) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("select public.agency_stage_delete($1,$2)", [organization.id, key]);
    return {};
  });
}

export async function reorderStages(keys: string[]): Promise<TaskResult> {
  if (!keys.every((k) => /^[a-z][a-z0-9_]{0,49}$/.test(k))) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("select public.agency_stage_reorder($1,$2::text[])", [organization.id, keys]);
    return {};
  });
}

export async function renameStage(key: string, label: string): Promise<TaskResult> {
  const p = z.string().trim().min(1).max(100).safeParse(label);
  if (!/^[a-z][a-z0-9_]{0,49}$/.test(key) || !p.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query(
      "update public.pipeline_stages set label_pl=$3 where organization_id=$1 and key=$2",
      [organization.id, key, p.data],
    );
    return {};
  });
}

export async function addComment(taskId: string, body: string): Promise<TaskResult> {
  const text = z.string().trim().min(1).max(2000).safeParse(body);
  if (!uuid.safeParse(taskId).success || !text.success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization, user }) => {
    await tx.query(
      "insert into public.task_comments (organization_id, task_id, author_user_id, body) values ($1,$2,$3,$4)",
      [organization.id, taskId, user.id, text.data],
    );
    return {};
  });
}

export async function deleteComment(id: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("delete from public.task_comments where organization_id=$1 and id=$2", [
      organization.id,
      id,
    ]);
    return {};
  });
}

export async function deleteTask(id: string): Promise<TaskResult> {
  if (!uuid.safeParse(id).success) return { error: t("tasks.invalid") };
  return run(async (tx, { organization }) => {
    await tx.query("delete from public.lead_tasks where organization_id=$1 and id=$2", [
      organization.id,
      id,
    ]);
    return {};
  });
}
