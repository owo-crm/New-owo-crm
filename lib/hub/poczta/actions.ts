"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { requireHub } from "../session";
import { createTask, updateTask } from "../tasks-repository";
import { TASK_STATUSES, type TaskStatus } from "../tasks";
import { disconnectBox } from "./connection";
import { deliver } from "./delivery";
import { missingTokens } from "./fields";
import { isEmptyHtml, sanitizeHtml } from "./html";
import {
  cancelScheduled, deleteDraft, deleteTemplate, markRead, saveDraft, saveTemplate, sendDraft, updateThread, type ThreadPatch,
} from "./repository";
import { warsawToIso } from "./time";
import { draftSchema, templateSchema, type DraftInput, type TemplateInput } from "./types";

/** Действия страницы «Poczta». Каждое проверяет вход и данные; права на строки держит RLS. */
export type Result = { ok: true } | { ok: false; error: string };
const failed = (): Result => ({ ok: false, error: t("hub.mail.errors.failed") });
const refresh = () => revalidatePath("/poczta", "layout");

export async function saveDraftAction(input: DraftInput): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return failed();
  const saved = await saveDraft(getDb(), userId, organizationId, parsed.data);
  return saved ? { ok: true } : { ok: false, error: t("hub.mail.errors.gone") };
}

/** scheduleAt: «2026-12-24T08:00» по Варшаве или null, если отправить сейчас. */
export async function sendDraftAction(
  input: DraftInput, scheduleAt: string | null,
): Promise<{ ok: true; outcome: "sent" | "scheduled" } | { ok: false; error: string }> {
  const { userId, organizationId } = await requireHub();
  const parsed = draftSchema.safeParse(input);
  const error = (text: string) => ({ ok: false as const, error: text });
  if (!parsed.success) return error(t("hub.mail.errors.failed"));
  const draft = parsed.data;
  if (!draft.recipients.length) return error(t("hub.mail.errors.recipients"));
  const bad = draft.recipients.find((r) => !z.email().safeParse(r.email).success);
  if (bad) return error(t("hub.mail.errors.address", { address: bad.email }));
  if (!draft.subject) return error(t("hub.mail.errors.subject"));
  if (isEmptyHtml(sanitizeHtml(draft.bodyHtml))) return error(t("hub.mail.errors.body"));
  const missing = missingTokens(draft.bodyHtml, draft.subject);
  if (missing.length) return error(t("hub.mail.errors.fields", { fields: missing.join(", ") }));
  const iso = scheduleAt === null ? null : warsawToIso(scheduleAt);
  if (scheduleAt !== null && (!iso || Date.parse(iso) <= Date.now())) return error(t("hub.mail.errors.past"));

  const db = getDb();
  const queued = await sendDraft(db, userId, organizationId, draft, iso);
  const outcome = queued === "queued" ? await deliver(db, process.env, draft.id) : queued;
  refresh();
  if (outcome === "gone") return error(t("hub.mail.errors.gone"));
  if (outcome === "own_box_needed") return error(t("hub.mail.errors.ownBox"));
  if (outcome === "not_connected") {
    const { rows } = await db.query<{ address: string }>(
      "select address from hub.mail_boxes where organization_id = $1 and id = $2", [organizationId, draft.boxId],
    );
    return error(t("hub.mail.errors.notConnected", { box: rows[0]?.address ?? "" }));
  }
  if (outcome === "rejected") {
    const { rows } = await db.query("select 1 from hub.mail_boxes where organization_id = $1 and id = $2 and provider = 'group'", [organizationId, draft.boxId]);
    if (rows.length) return error(t("hub.mail.errors.groupRejected"));
  }
  if (outcome !== "sent" && outcome !== "scheduled") return error(t(`hub.mail.errors.send.${outcome}`));
  return { ok: true, outcome };
}

/** Отключить свой ящик от Zoho. Загруженные письма остаются в Hub. */
export async function disconnectBoxAction(boxId: string): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  const done = await disconnectBox(getDb(), { organizationId, userId, boxId: z.uuid().parse(boxId) });
  refresh();
  return done ? { ok: true } : failed();
}

export async function discardDraftAction(id: string): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  await deleteDraft(getDb(), userId, organizationId, z.uuid().parse(id));
  refresh();
  return { ok: true };
}

export async function cancelScheduledAction(id: string): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  const canceled = await cancelScheduled(getDb(), userId, organizationId, z.uuid().parse(id));
  refresh();
  return canceled ? { ok: true } : { ok: false, error: t("hub.mail.errors.gone") };
}

export async function markReadAction(threadId: string, read: boolean) {
  const { userId, organizationId } = await requireHub();
  await markRead(getDb(), userId, organizationId, z.uuid().parse(threadId), Boolean(read));
  refresh();
}

const patchSchema = z.union([
  z.strictObject({ closed: z.boolean() }),
  z.strictObject({ clientId: z.uuid().nullable() }),
  z.strictObject({ assigneeId: z.uuid().nullable() }),
]);
export async function updateThreadAction(threadId: string, patch: ThreadPatch): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  const parsed = patchSchema.safeParse(patch);
  if (!parsed.success) return failed();
  await updateThread(getDb(), userId, organizationId, z.uuid().parse(threadId), parsed.data);
  refresh();
  return { ok: true };
}

const taskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  clientId: z.uuid().nullable(),
  assigneeId: z.uuid().nullable(),
  dueOn: z.iso.date().nullable(),
  sourceThreadId: z.uuid(),
});
export async function createTaskAction(input: z.infer<typeof taskSchema>): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return failed();
  await createTask(getDb(), userId, organizationId, parsed.data);
  refresh();
  return { ok: true };
}

export async function setTaskStatusAction(id: string, status: TaskStatus): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  await updateTask(getDb(), userId, organizationId, z.uuid().parse(id), { status: z.enum(TASK_STATUSES).parse(status) });
  refresh();
  return { ok: true };
}

export async function saveTemplateAction(input: TemplateInput): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  if (!input?.name?.trim()) return { ok: false, error: t("hub.mail.templates.nameRequired") };
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return failed();
  const saved = await saveTemplate(getDb(), userId, organizationId, parsed.data);
  refresh();
  return saved ? { ok: true } : failed();
}

export async function deleteTemplateAction(id: string): Promise<Result> {
  const { userId, organizationId } = await requireHub();
  await deleteTemplate(getDb(), userId, organizationId, z.uuid().parse(id));
  refresh();
  return { ok: true };
}
