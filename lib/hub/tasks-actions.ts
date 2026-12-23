"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { requireHub } from "./session";
import {
  STEP_KEYS,
  commentSchema,
  newTaskSchema,
  taskPatchSchema,
  type HubTask,
  type NewTask,
  type StepKey,
  type TaskComment,
  type TaskEvent,
  type TaskPatch,
} from "./tasks";
import { addTaskComment, createOnboarding, createTask, deleteTask, getTaskFeed, updateTask } from "./tasks-repository";

type Result<T> = { ok: true; data: T } | { ok: false };

/** Аргументы приходят из браузера: id проверяем здесь, поля в схемах lib/hub/tasks.ts. */
async function run<T>(label: string, fn: (ctx: Awaited<ReturnType<typeof requireHub>>) => Promise<T | null>): Promise<Result<T>> {
  const ctx = await requireHub();
  try {
    const data = await fn(ctx);
    return data === null ? { ok: false } : { ok: true, data };
  } catch (error) {
    console.error(`[hub] ${label}:`, error);
    return { ok: false };
  }
}

export async function addTask(input: NewTask): Promise<Result<HubTask>> {
  const result = await run("addTask", (c) => createTask(getDb(), c.userId, c.organizationId, newTaskSchema.parse(input)));
  revalidatePath("/zadania");
  return result;
}

export async function patchTask(id: string, patch: TaskPatch): Promise<Result<HubTask>> {
  const result = await run("patchTask", (c) =>
    updateTask(getDb(), c.userId, c.organizationId, z.uuid().parse(id), taskPatchSchema.parse(patch)),
  );
  revalidatePath("/zadania");
  return result;
}

export async function removeTask(id: string): Promise<Result<true>> {
  const result = await run("removeTask", async (c) =>
    (await deleteTask(getDb(), c.userId, c.organizationId, z.uuid().parse(id))) ? (true as const) : null,
  );
  revalidatePath("/zadania");
  return result;
}

export async function addOnboarding(clientId: string, assigneeId: string | null): Promise<Result<HubTask>> {
  const steps = Object.fromEntries(STEP_KEYS.map((k) => [k, t(`hub.tasks.onboarding.steps.${k}`)])) as Record<StepKey, string>;
  const result = await run("addOnboarding", (c) =>
    createOnboarding(getDb(), c.userId, c.organizationId, {
      clientId: z.uuid().parse(clientId),
      assigneeId: z.uuid().nullable().parse(assigneeId),
      title: t("hub.tasks.onboarding.title"),
      steps,
    }),
  );
  revalidatePath("/zadania");
  return result;
}

export async function loadTaskFeed(id: string): Promise<Result<{ comments: TaskComment[]; events: TaskEvent[] }>> {
  return run("loadTaskFeed", (c) => getTaskFeed(getDb(), c.userId, c.organizationId, z.uuid().parse(id)));
}

export async function commentTask(id: string, body: string): Promise<Result<TaskComment>> {
  const result = await run("commentTask", (c) =>
    addTaskComment(getDb(), c.userId, c.organizationId, z.uuid().parse(id), commentSchema.parse(body)),
  );
  revalidatePath("/zadania");
  return result;
}
