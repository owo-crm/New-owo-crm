"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ORG_COOKIE, getOrganizations, requireUser } from "@/lib/auth/session";
import { sqlState } from "@/lib/db";
import { t } from "@/lib/i18n";
import {
  FUND_CATEGORIES,
  addFundExpense,
  addPayout,
  deleteFundExpense,
  clientFromLead,
  linkClientOrg,
  saveClient,
  saveOrder,
  setOrderStatus,
  setSetupMark,
} from "./repository";
import { ORDER_STATUSES, clientInputSchema, orderInputSchema } from "./schemas";

/** Серверные действия кабинета агентства. Ошибки — по-польски, без технических деталей. */

export type ActionResult = { ok?: true; id?: string; error?: string; count?: number };

function refresh(clientId?: string | null) {
  revalidatePath("/agencja");
  if (clientId) revalidatePath(`/agencja/klienci/${clientId}`);
}

function fail(error: unknown, scope: string): ActionResult {
  console.error(`[agency] ${scope}`, (error as Error).message);
  // 23514 — проверка в базе (например, исполнитель не из команды).
  return {
    error: sqlState(error) === "23514" ? t("agency.errors.invalid") : t("common.unknownError"),
  };
}

export async function saveOrderAction(raw: unknown): Promise<ActionResult> {
  const parsed = orderInputSchema.safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const id = await saveOrder(parsed.data);
    if (!id) return { error: t("agency.errors.notFound") };
    refresh(parsed.data.clientId);
    return { ok: true, id };
  } catch (error) {
    return fail(error, "save order");
  }
}

export async function setOrderStatusAction(id: string, status: string): Promise<ActionResult> {
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(ORDER_STATUSES) })
    .safeParse({ id, status });
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const clientId = await setOrderStatus(parsed.data.id, parsed.data.status);
    if (!clientId) return { error: t("agency.errors.notFound") };
    refresh(clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "order status");
  }
}

export type ClientFormState = { error?: string; fields?: Record<string, string> };

export async function saveClientAction(
  _prev: ClientFormState,
  form: FormData,
): Promise<ClientFormState> {
  const parsed = clientInputSchema.safeParse({
    id: form.get("id") || undefined,
    name: form.get("name") ?? "",
    nip: form.get("nip") ?? "",
    contactName: form.get("contactName") ?? "",
    phone: form.get("phone") ?? "",
    email: form.get("email") ?? "",
    city: form.get("city") ?? "",
    status: form.get("status") ?? "lead",
    startedAt: form.get("startedAt") ?? "",
    note: form.get("note") ?? "",
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fields[String(issue.path[0])] = t("agency.errors.field");
    return { error: t("agency.errors.invalid"), fields };
  }
  let id: string | null;
  try {
    id = await saveClient(parsed.data);
  } catch (error) {
    return fail(error, "save client");
  }
  if (!id) return { error: t("agency.errors.notFound") };
  refresh(id);
  redirect(`/agencja/klienci/${id}`);
}

export async function toggleSetupMarkAction(
  clientId: string,
  step: string,
  done: boolean,
): Promise<ActionResult> {
  if (!z.uuid().safeParse(clientId).success || !/^[a-z_]{1,50}$/.test(step))
    return { error: t("agency.errors.invalid") };
  try {
    await setSetupMark(clientId, step, done);
    refresh(clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "setup mark");
  }
}

/** Привязать клиента к одной из организаций, где я участник (или отвязать). */
export async function linkClientOrgAction(clientId: string, orgId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(clientId).success) return { error: t("agency.errors.invalid") };
  const target = orgId === "" ? null : orgId;
  if (target && !(await getOrganizations()).some((o) => o.id === target))
    return { error: t("agency.errors.invalid") };
  try {
    await linkClientOrg(clientId, target);
    refresh(clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "link org");
  }
}

/** «Otwórz CRM klienta»: переключает текущую организацию на организацию клиента. */
export async function openClientCrmAction(orgId: string) {
  await requireUser();
  if (!(await getOrganizations()).some((o) => o.id === orgId)) return;
  (await cookies()).set(ORG_COOKIE, orgId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 31536000,
  });
  redirect("/dzisiaj");
}

/** Кнопка в карточке лида на этапе «Klient»: клиент агентства из лида. */
export async function clientFromLeadAction(leadId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(leadId).success) return { error: t("agency.errors.invalid") };
  let id: string;
  try {
    id = await clientFromLead(leadId);
  } catch (error) {
    return fail(error, "client from lead");
  }
  refresh(id);
  revalidatePath(`/leady/${leadId}`);
  redirect(`/agencja/klienci/${id}`);
}

export async function addFundExpenseAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      category: z.enum(FUND_CATEGORIES),
      label: z.string().trim().min(1).max(200),
      amountGrosze: z.number().int().min(1).max(10_000_000_000),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    await addFundExpense(parsed.data);
    refresh();
    return { ok: true };
  } catch (error) {
    return fail(error, "fund expense");
  }
}

export async function deleteFundExpenseAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { error: t("agency.errors.invalid") };
  try {
    await deleteFundExpense(id);
    refresh();
    return { ok: true };
  } catch (error) {
    return fail(error, "fund expense delete");
  }
}

export async function addPayoutAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      userId: z.uuid(),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      amountGrosze: z.number().int().min(1).max(10_000_000_000),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    await addPayout(parsed.data);
    refresh();
    return { ok: true };
  } catch (error) {
    return fail(error, "payout");
  }
}

// ───────── Услуги и вклады (решение 027) ─────────

const money = z.number().int().min(0).max(10_000_000_000);

export async function saveServiceAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      id: z.uuid().optional(),
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(500).nullable(),
      ownerId: z.uuid(),
      kind: z.enum(["project"]),
      active: z.boolean(),
      systemKey: z.enum(["crm", "ads"]).nullable().optional(),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const { saveService } = await import("./services");
    await saveService(parsed.data);
    revalidatePath("/agencja/uslugi");
    return { ok: true };
  } catch (error) {
    if (sqlState(error) === "23505") return { error: t("agency.services.duplicate") };
    return fail(error, "service");
  }
}

export async function setClientServiceAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      clientId: z.uuid(),
      serviceId: z.uuid(),
      monthlyBudgetGrosze: money.nullable(),
      active: z.boolean(),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const { setClientService } = await import("./services");
    await setClientService(parsed.data);
    refresh(parsed.data.clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "client service");
  }
}

export async function removeClientServiceAction(
  clientId: string,
  id: string,
): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { error: t("agency.errors.invalid") };
  try {
    const { removeClientService } = await import("./services");
    await removeClientService(id);
    refresh(clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "client service remove");
  }
}

export async function addContributionAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      userId: z.uuid(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      amountGrosze: money.min(1),
      note: z.string().trim().max(500).nullable(),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const { addContribution } = await import("./services");
    await addContribution(parsed.data);
    refresh();
    revalidatePath("/agencja/uslugi");
    return { ok: true };
  } catch (error) {
    return fail(error, "contribution");
  }
}

/**
 * Новый лид агентства, пошаговой формой. Сначала создаётся обычный лид (как ручной),
 * затем к нему пишутся данные агентства: кто привёл, услуги, рекламный бюджет.
 */
export async function createAgencyLeadAction(
  raw: unknown,
): Promise<{ id?: string; error?: string }> {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(200),
      contactName: z.string().trim().max(200).optional().default(""),
      phone: z.string().trim().max(40).optional().default(""),
      email: z.string().trim().max(254).optional().default(""),
      city: z.string().trim().max(120).optional().default(""),
      referredBy: z.uuid().nullable(),
      serviceIds: z.array(z.uuid()).max(20),
      monthlyBudgetGrosze: z.number().int().min(0).max(10_000_000_000).nullable(),
      note: z.string().trim().max(2000).optional().default(""),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  const input = parsed.data;
  if (!input.phone && !input.email) return { error: t("agency.lead.needContact") };

  const { createManualLead } = await import("@/lib/leads/actions");
  const form = new FormData();
  form.set("name", input.name);
  form.set("phone", input.phone);
  form.set("email", input.email);
  form.set("city", input.city);
  const created = await createManualLead(form);
  if (!created.id) return { error: created.error ?? t("agency.errors.invalid") };

  try {
    const { saveLeadDetails } = await import("./leads");
    await saveLeadDetails(created.id, {
      referredBy: input.referredBy,
      contactName: input.contactName || null,
      monthlyBudgetGrosze: input.monthlyBudgetGrosze,
      note: input.note || null,
      serviceIds: input.serviceIds,
    });
  } catch (error) {
    // Лид уже создан — не теряем его из-за необязательных полей.
    return { id: created.id, error: fail(error, "lead details").error };
  }
  revalidatePath("/leady");
  revalidatePath("/agencja");
  return { id: created.id };
}

/** Подключить рекламный кабинет клиента. Пока вводится вручную: импорт статистики впереди. */
export async function saveAdAccountAction(raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      clientId: z.uuid(),
      platform: z.enum(["google", "meta"]),
      externalId: z.string().trim().min(1).max(64),
      label: z.string().trim().max(120).nullable(),
    })
    .safeParse(raw);
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const { saveAdAccount } = await import("./ads");
    await saveAdAccount(parsed.data);
    refresh(parsed.data.clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "ad account");
  }
}

export async function removeAdAccountAction(clientId: string, id: string): Promise<ActionResult> {
  const parsed = z.object({ clientId: z.uuid(), id: z.uuid() }).safeParse({ clientId, id });
  if (!parsed.success) return { error: t("agency.errors.invalid") };
  try {
    const { removeAdAccount } = await import("./ads");
    await removeAdAccount(parsed.data.clientId, parsed.data.id);
    refresh(parsed.data.clientId);
    return { ok: true };
  } catch (error) {
    return fail(error, "ad account");
  }
}

/** «Przekształć w klienta»: клиент агентства из лида, без перехода на другой экран. */
export async function convertLeadAction(leadId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(leadId).success) return { error: t("agency.errors.invalid") };
  try {
    const id = await clientFromLead(leadId);
    refresh(id);
    revalidatePath("/leady");
    revalidatePath(`/leady/${leadId}`);
    return { ok: true, id };
  } catch (error) {
    return fail(error, "convert lead");
  }
}

/** Настройки лида агентства из карточки: контакт, кто привёл, услуги, бюджет, заметка. */
export async function saveLeadSettingsAction(leadId: string, raw: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      referredBy: z.uuid().nullable(),
      contactName: z.string().trim().max(200).nullable(),
      monthlyBudgetGrosze: z.number().int().min(0).max(10_000_000_000).nullable(),
      note: z.string().trim().max(2000).nullable(),
      serviceIds: z.array(z.uuid()).max(20),
    })
    .safeParse(raw);
  if (!z.uuid().safeParse(leadId).success || !parsed.success)
    return { error: t("agency.errors.invalid") };
  try {
    const { saveLeadDetails } = await import("./leads");
    await saveLeadDetails(leadId, parsed.data);
    revalidatePath(`/leady/${leadId}`);
    return { ok: true };
  } catch (error) {
    return fail(error, "lead settings");
  }
}

/** Удаление лида (и клиента без заказов) из карточки. Владелец/админ; клиент с заказами не удаляется. */
export async function deleteLeadAction(leadId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(leadId).success) return { error: t("agency.errors.invalid") };
  try {
    const { withOrg } = await import("@/lib/db/user");
    await withOrg((tx, { organization }) =>
      tx.query("select public.cabinet_delete_lead($1,$2)", [organization.id, leadId]),
    );
  } catch (error) {
    const state = sqlState(error);
    return {
      error: t(
        state === "23503"
          ? "cab.deleteHasOrders"
          : state === "42501"
            ? "cab.deleteForbidden"
            : "common.unknownError",
      ),
    };
  }
  revalidatePath("/", "layout");
  redirect("/leady");
}

/** Klient z zleceniami nie jest usuwany (historia finansowa) — oznaczamy go jako utraconego; znika z listy «Klienci». */
export async function setClientLostAction(leadId: string, lost: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(leadId).success) return { error: t("agency.errors.invalid") };
  try {
    const { withOrg } = await import("@/lib/db/user");
    await withOrg((tx, { organization }) =>
      tx.query(
        "update public.agency_clients set status = $3 where organization_id = $1 and lead_id = $2",
        [organization.id, leadId, lost ? "lost" : "active"],
      ),
    );
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error, "client lost");
  }
}

/** Usunięcie klienta (także bez leada). Klient ze zleceniami nie jest kasowany. */
export async function deleteClientAction(clientId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(clientId).success) return { error: t("agency.errors.invalid") };
  try {
    const { withOrg } = await import("@/lib/db/user");
    await withOrg((tx, { organization }) =>
      tx.query("select public.cabinet_delete_client($1,$2)", [organization.id, clientId]),
    );
  } catch (error) {
    const state = sqlState(error);
    return {
      error: t(
        state === "23503"
          ? "cab.deleteHasOrders"
          : state === "42501"
            ? "cab.deleteForbidden"
            : "common.unknownError",
      ),
    };
  }
  revalidatePath("/", "layout");
  redirect("/agencja/klienci");
}

/** Status «utracony» po id klienta (także bez leada). */
export async function setClientStatusLostAction(
  clientId: string,
  lost: boolean,
): Promise<ActionResult> {
  if (!z.uuid().safeParse(clientId).success) return { error: t("agency.errors.invalid") };
  try {
    const { withOrg } = await import("@/lib/db/user");
    await withOrg((tx, { organization }) =>
      tx.query(
        "update public.agency_clients set status = $3 where organization_id = $1 and id = $2",
        [organization.id, clientId, lost ? "lost" : "active"],
      ),
    );
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error, "client lost");
  }
}
