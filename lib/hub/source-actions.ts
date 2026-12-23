"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { syncAdAccounts } from "@/lib/ads/sync";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { requireHub } from "./session";
import { SOURCE_PLATFORMS, type Available, type Comparison } from "./sources";
import * as repo from "./sources-repository";

export type SourceResult = { ok: true } | { ok: false; error: string };

const uuid = z.uuid();
const ERRORS = {
  gone: "hub.sources.errors.gone",
  unavailable: "hub.sources.errors.unavailable",
  taken: "hub.sources.errors.taken",
  otherCrm: "hub.sources.errors.otherCrm",
  sameSite: "hub.sources.errors.sameSite",
  hasSources: "hub.sources.errors.hasSources",
  crmTaken: "hub.sources.errors.crmTaken",
  google: "hub.sources.errors.google",
} as const;

const failed = (error: repo.SourceError, detail?: string) => ({ ok: false as const, error: detail ?? t(ERRORS[error]) });

function done(result: { ok: true } | { ok: false; error: repo.SourceError; detail?: string }): SourceResult {
  revalidatePath("/klienci", "layout");
  revalidatePath("/polaczenia");
  return result.ok ? { ok: true } : failed(result.error, result.detail);
}

export async function availableSourcesAction(): Promise<Available> {
  return repo.listAvailable(getDb(), process.env, await requireHub());
}

export async function setClientCrmAction(clientId: string, crmId: string | null): Promise<SourceResult> {
  const who = await requireHub();
  return done(await repo.setClientCrm(getDb(), who, uuid.parse(clientId), uuid.nullable().parse(crmId)));
}

export async function attachSourceAction(clientId: string, platform: string, externalId: string): Promise<SourceResult> {
  const who = await requireHub();
  const result = await repo.attachSource(
    getDb(),
    process.env,
    who,
    uuid.parse(clientId),
    z.enum(SOURCE_PLATFORMS).parse(platform),
    z.string().min(1).max(200).parse(externalId),
  );
  // Первые цифры сразу. Ошибка загрузки сохранится у аккаунта и будет видна на странице клиента.
  if (result.ok) {
    await syncAdAccounts(getDb(), process.env, new Date(), fetch, {
      organizationId: result.organizationId,
      accountId: result.accountId,
    }).catch((e) => console.error("[hub-sources]", (e as Error).message));
  }
  return done(result);
}

export async function detachSourceAction(clientId: string, sourceId: string): Promise<SourceResult> {
  const who = await requireHub();
  return done(await repo.detachSource(getDb(), who, uuid.parse(clientId), uuid.parse(sourceId)));
}

export async function compareSourceAction(
  clientId: string,
  sourceId: string,
): Promise<{ ok: true; comparison: Comparison } | { ok: false; error: string }> {
  const who = await requireHub();
  const result = await repo.compareSource(getDb(), process.env, who, uuid.parse(clientId), uuid.parse(sourceId));
  return result.ok ? result : failed(result.error, result.detail);
}

export async function setUseHubAction(clientId: string, sourceId: string, useHub: boolean): Promise<SourceResult> {
  const who = await requireHub();
  return done(await repo.setUseHub(getDb(), process.env, who, uuid.parse(clientId), uuid.parse(sourceId), z.boolean().parse(useHub)));
}

export async function disconnectGoogleAction(): Promise<SourceResult> {
  await repo.deleteGoogleConnection(getDb(), await requireHub());
  return done({ ok: true });
}
