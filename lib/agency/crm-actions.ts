"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser, getDb, one } from "@/lib/db";
import { requireAgency } from "@/lib/agency/repository";
import { slugify } from "@/lib/organizations/slug";
import { isPresetKey } from "@/lib/presets";
import { t } from "@/lib/i18n";

export type CrmResult = { ok?: true; error?: string };

/**
 * «Utwórz CRM klienta»: kabinet klienta z wybraną branżą, wszystkie moduły włączone (bez cen i abonamentów),
 * udział OWO Ads — serwisowy, klient agencji powiązany. Tylko administrator platformy.
 */
export async function createClientCrmAction(clientId: string, preset: string): Promise<CrmResult> {
  const { organization, user } = await requireAgency();
  if (!user.isPlatformAdmin) return { error: t("agency.errors.adminOnly") };
  if (!z.uuid().safeParse(clientId).success || !isPresetKey(preset))
    return { error: t("agency.errors.invalid") };
  try {
    await asUser(getDb(), user.id, async (tx) => {
      const client = await one<{ name: string; client_org_id: string | null }>(
        tx,
        "select name, client_org_id from public.agency_clients where organization_id=$1 and id=$2",
        [organization.id, clientId],
      );
      if (!client || client.client_org_id) throw new Error("client missing or already linked");
      const name = (client.name.length >= 2 ? client.name : `${client.name} CRM`).slice(0, 120);
      const created = await one<{ id: string }>(
        tx,
        "select public.create_organization($1,$2,$3) as id",
        [name, slugify(name) || "klient", preset],
      );
      await tx.query("select public.mark_service_membership($1)", [created!.id]);
      await tx.query(
        "update public.agency_clients set client_org_id=$3 where organization_id=$1 and id=$2",
        [organization.id, clientId, created!.id],
      );
    });
  } catch (error) {
    console.error("[agency] create crm", (error as Error).message);
    return { error: t("common.unknownError") };
  }
  revalidatePath(`/agencja/klienci/${clientId}`);
  return { ok: true };
}
