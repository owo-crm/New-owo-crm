"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { warsawDay } from "../poczta/time";
import { requireHub } from "../session";
import { isOver, periodFrom } from "./report";
import { saveReportFields, setRecipient, setReportAuto } from "./repository";
import { sendReport } from "./send";

/** Действия страницы «Przygotuj raport». Каждое проверяет вход и данные. */
type Result = { ok: true } | { ok: false; error: string };
const refresh = () => revalidatePath("/poczta", "layout");
const answer = (ok: boolean): Result => {
  refresh();
  return ok ? { ok: true } : { ok: false, error: t("hub.mail.build.errors.save") };
};

const target = z.object({ clientId: z.uuid(), kind: z.enum(["week", "month"]), from: z.iso.date() });
export type ReportTarget = z.infer<typeof target>;
const number = z.number().int().min(0).max(2_000_000_000).nullable();
const fields = z.object({ note: z.string().trim().max(2000), organicReach: number, newClients: number });

export async function saveReportAction(where: ReportTarget, input: z.infer<typeof fields>): Promise<Result> {
  const who = await requireHub();
  const { clientId, kind, from } = target.parse(where);
  const parsed = fields.safeParse(input);
  return answer(parsed.success && (await saveReportFields(getDb(), who, clientId, periodFrom(kind, from), parsed.data)));
}

export async function setRecipientAction(clientId: string, contactId: string, on: boolean): Promise<Result> {
  const who = await requireHub();
  return answer(await setRecipient(getDb(), who, z.uuid().parse(clientId), z.uuid().parse(contactId), z.boolean().parse(on)));
}

export async function setReportAutoAction(clientId: string, on: boolean): Promise<Result> {
  const who = await requireHub();
  return answer(await setReportAuto(getDb(), who, z.uuid().parse(clientId), z.boolean().parse(on)));
}

/** Уходит клиенту. Вызывается только из окна подтверждения. */
export async function sendReportAction(where: ReportTarget): Promise<{ ok: true; demo: boolean } | { ok: false; error: string }> {
  const { userId, organizationId } = await requireHub();
  const { clientId, kind, from } = target.parse(where);
  const period = periodFrom(kind, from);
  if (!isOver(period, warsawDay(new Date()))) return { ok: false, error: t("hub.mail.build.errors.gone") };
  const result = await sendReport(getDb(), process.env, { organizationId, clientId, period, senderId: userId });
  refresh();
  return result.ok ? result : { ok: false, error: t(`hub.mail.build.errors.${result.error}`) };
}
