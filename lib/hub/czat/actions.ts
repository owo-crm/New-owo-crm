"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireHub } from "../session";
import { newTaskSchema, type NewTask } from "../tasks";
import { createTask } from "../tasks-repository";
import { REACTIONS, channelName, messageSchema, type ChatMessage, type NewMessage } from "./chat";
import {
  createChannel, editMessage, linkTask, openDirect, sendMessage, setDeleted, setReaction, updateChannel,
} from "./repository";

/** Действия чата. Каждое проверяет вход и данные; права на строки держит RLS. */
type Result<T> = { ok: true; data: T } | { ok: false };

async function run<T>(label: string, fn: (ctx: Awaited<ReturnType<typeof requireHub>>) => Promise<T | null>): Promise<Result<T>> {
  const ctx = await requireHub();
  try {
    const data = await fn(ctx);
    return data === null ? { ok: false } : { ok: true, data };
  } catch (error) {
    console.error(`[hub] czat ${label}:`, error);
    return { ok: false };
  }
}
const uuid = (value: string) => z.uuid().parse(value);
const nameSchema = z.string().transform(channelName).refine(Boolean);

export async function sendMessageAction(input: NewMessage): Promise<Result<ChatMessage>> {
  return run("send", (c) => sendMessage(getDb(), c, messageSchema.parse(input)));
}

export async function editMessageAction(id: string, body: string): Promise<Result<ChatMessage>> {
  return run("edit", (c) => editMessage(getDb(), c, uuid(id), z.string().trim().max(8000).parse(body)));
}

export async function deleteMessageAction(id: string, deleted: boolean): Promise<Result<true>> {
  return run("delete", async (c) => ((await setDeleted(getDb(), c, uuid(id), z.boolean().parse(deleted))) ? (true as const) : null));
}

export async function reactAction(id: string, emoji: string, on: boolean): Promise<Result<true>> {
  return run("react", async (c) => {
    await setReaction(getDb(), c, uuid(id), z.enum(REACTIONS).parse(emoji), z.boolean().parse(on));
    return true as const;
  });
}

export async function openDirectAction(personId: string): Promise<Result<string>> {
  return run("direct", (c) => openDirect(getDb(), c, uuid(personId)));
}

export async function createChannelAction(name: string): Promise<Result<string>> {
  return run("channel", (c) => createChannel(getDb(), c, nameSchema.parse(name)));
}

export async function updateChannelAction(id: string, patch: { name: string } | { archived: boolean }): Promise<Result<"ok" | "taken">> {
  return run("channel", async (c) => {
    const clean = "name" in patch ? { name: nameSchema.parse(patch.name) } : { archived: z.boolean().parse(patch.archived) };
    const outcome = await updateChannel(getDb(), c, uuid(id), clean);
    return outcome === "gone" ? null : outcome;
  });
}

/** Задача из сообщения: сама задача и связь с сообщением в обе стороны. */
export async function taskFromMessageAction(messageId: string, input: NewTask): Promise<Result<ChatMessage>> {
  const result = await run("task", async (c) => {
    const db = getDb();
    const id = uuid(messageId);
    const task = await createTask(db, c.userId, c.organizationId, newTaskSchema.parse(input));
    return linkTask(db, c, id, task.id);
  });
  revalidatePath("/zadania");
  return result;
}
