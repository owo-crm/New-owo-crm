"use server";
import { z } from "zod";
import { withOrg } from "@/lib/db/user";
import { t } from "@/lib/i18n";
import { editLead } from "@/lib/leads/actions";
import { getLead } from "@/lib/leads/queries";
import { revalidatePath } from "next/cache";

const input = z.object({
  id: z.uuid(),
  outcome: z.enum(["won", "lost", "reopen"]),
  reason: z.string().trim().max(200).optional(),
  // Prowizja / wartość transakcji w zł (opcjonalnie).
  valueZl: z.number().min(0).max(1_000_000_000).optional(),
});

export type CloseResult = { error?: string };

/** Zamknięcie leada: sukces (z prowizją), utracony (z powodem) albo wznowienie. Zapisuje notatkę w historii. */
export async function closeLead(raw: z.input<typeof input>): Promise<CloseResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { error: t("leads.invalidValue") };
  const { id, outcome, reason, valueZl } = parsed.data;
  const lead = await getLead(id);
  if (!lead) return { error: t("leads.saveError") };
  const stages = await withOrg((tx, { organization }) =>
    tx.query<{ key: string; kind: string; position: number }>(
      "select key, kind, position from public.pipeline_stages where organization_id=$1 order by position",
      [organization.id],
    ),
  );
  const rows = stages.rows;
  const target =
    outcome === "won"
      ? rows.find((s) => s.kind === "won")
      : outcome === "lost"
        ? (rows.find((s) => s.kind === "lost" && s.key === "lost") ??
          rows.find((s) => s.kind === "lost" && s.key !== "spam"))
        : (rows.find((s) => s.key === "contacted") ?? rows.find((s) => s.kind === "open"));
  if (!target) return { error: t("leads.saveError") };
  const moved = await editLead(id, lead.updated_at, "stage_key", target.key);
  if (moved.error) return { error: moved.error };
  const closed =
    outcome === "reopen"
      ? null
      : {
          outcome,
          reason: reason || null,
          value_grosze: valueZl ? Math.round(valueZl * 100) : null,
        };
  const note =
    outcome === "won"
      ? `Zakończone sukcesem${valueZl ? ` · prowizja/wartość: ${valueZl} zł` : ""}${reason ? ` · ${reason}` : ""}`
      : outcome === "lost"
        ? `Utracone${reason ? ` · powód: ${reason}` : ""}`
        : "Lead wznowiony";
  try {
    await withOrg(async (tx, { user, organization }) => {
      await tx.query(
        "update public.leads set custom_fields = case when $3::jsonb is null then custom_fields - 'closed' else custom_fields || jsonb_build_object('closed', $3::jsonb) end where organization_id=$1 and id=$2",
        [organization.id, id, closed ? JSON.stringify(closed) : null],
      );
      await tx.query(
        "insert into public.lead_events (organization_id, lead_id, type, actor_user_id, payload) values ($1,$2,'note',$3,$4)",
        [organization.id, id, user.id, { text: note }],
      );
    });
  } catch {
    return { error: t("leads.saveError") };
  }
  revalidatePath("/", "layout");
  revalidatePath(`/leady/${id}`);
  return {};
}
