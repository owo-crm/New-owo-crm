import { one, type Queryable } from "../db/core.ts";
import type { IngestRepository, IngestResult, NormalizedLead } from "./ingest.ts";

/** Сохранение лида одной транзакцией (SQL ingest_lead / ingest_lead_once с submission_id). */
export function createIngestRepository(
  q: Queryable,
  submissionId?: string | null,
  options: { mergeRepeats?: boolean } = {},
): IngestRepository {
  return {
    async saveLead(context, lead) {
      if (options.mergeRepeats && (lead.phone_e164 || lead.email)) {
        const repeat = await mergeRepeat(q, context.organizationId, lead);
        if (repeat) return repeat;
      }
      const row = await one<{ result: { id: string; number: number; duplicate_ids: string[] } }>(
        q,
        submissionId
          ? "select public.ingest_lead_once($1, $2, $3, $4, $5, $6) as result"
          : "select public.ingest_lead($1, $2, $3, $4, $5) as result",
        [
          context.organizationId,
          context.channelId,
          context.sourceLabel,
          context.consentAt,
          lead,
          ...(submissionId ? [submissionId] : []),
        ],
      );
      const result = row!.result;
      return {
        id: result.id,
        number: result.number,
        duplicateIds: result.duplicate_ids,
      } satisfies IngestResult;
    },
  };
}

/**
 * Тот же человек (телефон, а без телефона — e-mail) снова оставил заявку, пока его лид открыт
 * (последние 30 дней): новый лид не создаём, в карточку пишем заметку. Повтор той же отправки
 * в течение 2 минут (ретрай формы) заметку не дублирует.
 */
async function mergeRepeat(q: Queryable, org: string, lead: NormalizedLead): Promise<IngestResult | null> {
  const open = await one<{ id: string; number: number }>(
    q,
    `select l.id, l.number from public.leads l
       join public.pipeline_stages st on st.organization_id = l.organization_id and st.key = l.stage_key
      where l.organization_id = $1 and l.deleted_at is null and st.kind = 'open'
        and l.created_at > now() - interval '30 days'
        and (($2::text is not null and l.phone_e164 = $2) or ($2::text is null and $3::text is not null and lower(l.email) = lower($3)))
      order by l.created_at desc limit 1`,
    [org, lead.phone_e164, lead.email],
  );
  if (!open) return null;
  const where = [lead.topic, typeof lead.custom_fields?.strona_wejscia === "string" ? lead.custom_fields.strona_wejscia : null]
    .filter(Boolean)
    .join(" · ");
  await q.query(
    `insert into public.lead_events (organization_id, lead_id, type, payload)
     select $1, $2, 'note', jsonb_build_object('text', $3::text, 'repeat', true)
      where not exists (select 1 from public.lead_events e where e.organization_id = $1 and e.lead_id = $2
                          and e.type = 'note' and e.payload->>'repeat' = 'true' and e.created_at > now() - interval '2 minutes')`,
    [org, open.id, `Ponowne zgłoszenie z formularza${where ? ` (${where})` : ""}${lead.message ? `: ${lead.message.slice(0, 500)}` : ""}`],
  );
  await q.query("update public.leads set updated_at = now() where organization_id = $1 and id = $2", [org, open.id]);
  return { id: open.id, number: open.number, duplicateIds: [], repeat: true };
}
