"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { clientSchema, contactSchema, linksSchema, normalizeUrl, stageSchema, type ClientLink } from "./clients";
import * as repo from "./clients-repository";
import { requireHub } from "./session";

/** Ответ действия: ok или текст ошибки (общий и по полям). Данные из браузера здесь всегда проверяются заново. */
export type ActionResult = { ok: true; id?: string } | { ok: false; error?: string; errors?: Record<string, string> };
/** stage: где клиент оказался. Дальше, чем просили, если следующий шаг уже закрыт в задачах. */
export type StageResult = { ok: true; stage: number } | { ok: false; error?: string };

const uuid = z.uuid();
const ERRORS = {
  required: "hub.clients.errors.required",
  tooLong: "hub.clients.errors.tooLong",
  email: "hub.clients.errors.email",
  phone: "hub.clients.errors.phone",
} as const;

const fieldErrors = (error: z.ZodError): ActionResult => {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0])] ??= t(ERRORS[issue.message as keyof typeof ERRORS] ?? "hub.ui.failed");
  }
  return { ok: false, errors };
};
const gone = (): ActionResult => ({ ok: false, error: t("hub.clients.errors.gone") });

function done(found: boolean, id?: string): ActionResult {
  if (!found) return gone();
  revalidatePath("/klienci", "layout");
  return { ok: true, id };
}

export async function createClientAction(input: unknown, stage: number): Promise<ActionResult> {
  const who = await requireHub();
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) return fieldErrors(parsed.error);
  return done(true, await repo.createClient(getDb(), who, parsed.data, stageSchema.parse(stage)));
}

export async function updateClientAction(id: string, input: unknown): Promise<ActionResult> {
  const who = await requireHub();
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) return fieldErrors(parsed.error);
  return done(await repo.updateClient(getDb(), who, uuid.parse(id), parsed.data));
}

export async function setStageAction(id: string, from: number, to: number, since?: string): Promise<StageResult> {
  const who = await requireHub();
  const stage = await repo.setStage(
    getDb(),
    who,
    uuid.parse(id),
    stageSchema.parse(from),
    stageSchema.parse(to),
    since === undefined ? undefined : z.iso.datetime({ offset: true }).parse(since),
  );
  revalidatePath("/klienci", "layout"); // и при отказе: показать, что изменил другой партнёр
  revalidatePath("/zadania"); // шаги онбординга закрываются вместе с этапом
  return stage === null ? { ok: false, error: t("hub.clients.errors.stale") } : { ok: true, stage };
}

export async function setArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const who = await requireHub();
  return done(await repo.setArchived(getDb(), who, uuid.parse(id), z.boolean().parse(archived)));
}

export async function saveContactAction(clientId: string, contactId: string | null, input: unknown): Promise<ActionResult> {
  const who = await requireHub();
  const raw = z.object({ email: z.string() }).loose().parse(input);
  const parsed = contactSchema.safeParse({ ...raw, email: raw.email.trim().toLowerCase() });
  if (!parsed.success) return fieldErrors(parsed.error);
  return done(
    await repo.saveContact(getDb(), who, uuid.parse(clientId), contactId === null ? null : uuid.parse(contactId), parsed.data),
  );
}

export async function deleteContactAction(clientId: string, contactId: string): Promise<ActionResult> {
  const who = await requireHub();
  return done(await repo.deleteContact(getDb(), who, uuid.parse(clientId), uuid.parse(contactId)));
}

/** Пустая строка = ссылки нет. Ошибки приходят по виду ссылки: { site: "…" }. */
export async function saveLinksAction(clientId: string, input: unknown): Promise<ActionResult> {
  const who = await requireHub();
  const errors: Record<string, string> = {};
  const links: ClientLink[] = [];
  for (const link of linksSchema.parse(input)) {
    const url = normalizeUrl(link.url);
    if (url === null) errors[link.kind] = t("hub.clients.errors.url");
    else if (url) links.push({ ...link, url });
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return done(await repo.saveLinks(getDb(), who, uuid.parse(clientId), links));
}
