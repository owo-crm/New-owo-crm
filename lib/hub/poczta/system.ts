import { z } from "zod";
import { asService, one, type Database, type Queryable } from "../../db/core.ts";
import { cleanLine, mailToText, parseAddresses } from "./incoming.ts";
import { clientByEmail } from "./sync.ts";
import type { Env, Fetch } from "./zoho.ts";

/**
 * Письма, которые отправляют сами наши системы с owocrm.com: рапорты и уведомления.
 * Источник: журнал Resend, а не код отправки, поэтому видно всё, что ушло с наших доменов, кто бы это ни отправил.
 * Hub только читает. Нужен ключ Resend с полным доступом: HUB_RESEND_API_KEY, иначе берём RESEND_API_KEY.
 */
const EVERY_MINUTES = 5;
const HISTORY_DAYS = 60;
const PAGE = 100;
const MAX_PAGES = 20;
const BODIES = 40;

export const systemKey = (env: Env) => env.HUB_RESEND_API_KEY || env.RESEND_API_KEY || "";
export const systemDomains = (env: Env) =>
  (env.HUB_SYSTEM_DOMAINS || "owocrm.com,owoads.com").split(/[,;\s]+/).map((d) => d.trim().toLowerCase()).filter(Boolean);

/** Коды входа и сброс пароля в Hub не показываем никому: по ним можно войти за другого. */
export const isSecretMail = (subject: string) =>
  /(^|[^\p{L}])(kod|kody|kodu|code|codes|otp|pin|hasło|hasła|haseł|password|reset\p{L}*|zalogu\p{L}*|logowani\p{L}*|log ?in|sign ?in|weryfik\p{L}*|verif\p{L}*|magic link|код\p{L}*|парол\p{L}*)([^\p{L}]|$)/iu.test(subject);
export const isReport = (subject: string) => /raport|report|отч[её]т|podsumowanie (tygodnia|miesiąca)/i.test(subject);

const itemSchema = z.object({
  id: z.string().min(1).max(100),
  to: z.union([z.array(z.string()), z.string()]).nullish(),
  from: z.string(),
  created_at: z.string(),
  subject: z.string().nullish(),
  last_event: z.string().nullish(),
});
type Item = z.infer<typeof itemSchema>;
const listSchema = z.object({ has_more: z.boolean().optional(), data: z.array(itemSchema) });

/** Resend: «2026-12-22 07:00:01.123+00». */
export const resendTime = (value: string) => {
  const time = Date.parse(value.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

type State = { type: "delivered" | "opened" | "clicked" | "bounced" | null; bounced: boolean };
const STATES: Record<string, State> = {
  delivered: { type: "delivered", bounced: false },
  opened: { type: "opened", bounced: false },
  clicked: { type: "clicked", bounced: false },
  bounced: { type: "bounced", bounced: true },
  failed: { type: "bounced", bounced: true },
  suppressed: { type: "bounced", bounced: true },
};
/** Ещё не отправлены: их покажем, когда уйдут. */
const NOT_YET = ["queued", "scheduled", "canceled"];

class ResendError extends Error {
  readonly denied: boolean;
  constructor(status: number) {
    super(`resend_${status}`);
    this.denied = status === 401 || status === 403;
  }
}

async function get<T>(env: Env, path: string, schema: z.ZodType<T>, request: Fetch) {
  const base = (env.RESEND_API_URL || "https://api.resend.com").replace(/\/$/, "");
  const response = await request(`${base}${path}`, {
    headers: { Authorization: `Bearer ${systemKey(env)}` }, signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new ResendError(response.status);
  return schema.parse(await response.json());
}

type Box = { id: string; organizationId: string; first: boolean };

export async function syncSystemMail(db: Database, env: Env, request: Fetch = fetch, now = Date.now()) {
  if (!systemKey(env)) return;
  const box = await one<Box>(
    db,
    `update hub.mail_boxes set next_sync_at = now() + make_interval(mins => $1)
      where kind = 'system' and provider in ('none', 'resend') and next_sync_at <= now()
      returning id, organization_id as "organizationId", synced_at is null as first`,
    [EVERY_MINUTES],
  );
  if (!box) return;
  try {
    const items = await readLog(db, env, box, request, now);
    let bodies = 0;
    for (const item of items.reverse()) {
      if (await storeItem(db, env, box, item, bodies < BODIES, request, now)) bodies++;
    }
    await db.query("update hub.mail_boxes set provider = 'resend', problem = '', synced_at = now() where id = $1", [box.id]);
  } catch (error) {
    console.error("[hub-mail] resend", (error as Error).message);
    // Ключ «только отправка» журнал не отдаёт. Повторяем раз в час: ключ могли заменить.
    const denied = error instanceof ResendError && error.denied;
    await db.query("update hub.mail_boxes set provider = 'resend', problem = $2, next_sync_at = now() + make_interval(mins => $3) where id = $1", [
      box.id, denied ? "auth" : "sync", denied ? 60 : EVERY_MINUTES,
    ]);
  }
}

/** Журнал от новых к старым. Статусы меняются (открыли, отклонили), поэтому последние дни перечитываем. */
async function readLog(db: Database, env: Env, box: Box, request: Fetch, now: number) {
  const domains = systemDomains(env);
  const since = now - (box.first ? HISTORY_DAYS : 7) * 86_400_000;
  const items: Item[] = [];
  let after = "";
  for (let page = 0; page < (box.first ? MAX_PAGES : 5); page++) {
    const list = await get(env, `/emails?limit=${PAGE}${after && `&after=${encodeURIComponent(after)}`}`, listSchema, request);
    for (const item of list.data) {
      const domain = parseAddresses(item.from)[0]?.email.split("@")[1] ?? "";
      const at = resendTime(item.created_at);
      if (at && Date.parse(at) >= since && domains.includes(domain) && !isSecretMail(item.subject ?? "") && !NOT_YET.includes(item.last_event ?? "")) {
        items.push(item);
      }
    }
    const last = list.data.at(-1);
    if (!list.has_more || !last || Date.parse(resendTime(last.created_at) ?? "") < since) break;
    after = last.id;
  }
  return items;
}

/** true: загружали текст письма. */
async function storeItem(db: Database, env: Env, box: Box, item: Item, mayLoad: boolean, request: Fetch, now: number) {
  const externalId = `resend:${item.id}`;
  const state = STATES[item.last_event ?? ""] ?? { type: null, bounced: false };
  const known = await one<{ id: string; loaded: boolean }>(
    db, "select id, body_text <> '' as loaded from hub.mail_messages where organization_id = $1 and external_id = $2", [box.organizationId, externalId],
  );
  const subject = cleanLine(item.subject ?? "", 500);
  const report = isReport(subject);
  let text = "";
  // Текст храним только у рапортов. В уведомлениях бывают данные клиентов наших клиентов, им в Hub не место.
  const load = report && mayLoad && !known?.loaded;
  if (load) {
    const full = await get(env, `/emails/${encodeURIComponent(item.id)}`, z.object({ html: z.string().nullish(), text: z.string().nullish() }), request);
    text = full.html ? mailToText(full.html) : (full.text ?? "").replace(/\u0000/g, "").slice(0, 200_000);
  }
  const at = resendTime(item.created_at)!;
  await asService(db, async (tx) => {
    const id = known?.id ?? (await insertItem(tx, box, item, { externalId, subject, report, at }));
    if (!id) return;
    if (text) await tx.query("update hub.mail_messages set body_text = $3 where organization_id = $1 and id = $2", [box.organizationId, id, text]);
    if (state.bounced) {
      await tx.query("update hub.mail_messages set status = 'bounced' where organization_id = $1 and id = $2 and status = 'sent'", [box.organizationId, id]);
    }
    if (!state.type) return;
    // Состояние заметили в пределах одного прохода после отправки: время верное до пяти минут. Иначе оно неизвестно.
    const exact = Boolean(known) || now - Date.parse(at) < EVERY_MINUTES * 60_000;
    await tx.query(
      `insert into hub.mail_events (organization_id, message_id, type, at, approx)
       select $1, $2, $3, case when $4::boolean then now() else $5::timestamptz end, not $4::boolean
        where not exists (select 1 from hub.mail_events where organization_id = $1 and message_id = $2 and type = $3)`,
      [box.organizationId, id, state.type, exact, at],
    );
  });
  return load;
}

async function insertItem(
  tx: Queryable, box: Box, item: Item, m: { externalId: string; subject: string; report: boolean; at: string },
) {
  const from = parseAddresses(item.from)[0];
  const recipients = parseAddresses([item.to ?? []].flat().join(","));
  const client = await clientByEmail(tx, box.organizationId, recipients.map((r) => r.email));
  const thread = (await one<{ id: string }>(
    tx,
    "insert into hub.mail_threads (organization_id, box_id, client_id, subject, category) values ($1, $2, $3, $4, $5) returning id",
    [box.organizationId, box.id, client, m.subject, m.report ? "report" : "notification"],
  ))!;
  const { id } = (await one<{ id: string }>(
    tx,
    `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_name, from_email, recipients, subject, track, sent_at, external_id)
     values ($1, $2, 'out', 'sent', $3, $4, $5::jsonb, $6, false, $7, $8) returning id`,
    [box.organizationId, thread.id, from?.name ?? "", from?.email ?? "", JSON.stringify(recipients), m.subject, m.at, m.externalId],
  ))!;
  await tx.query("insert into hub.mail_events (organization_id, message_id, type, at) values ($1, $2, 'sent', $3)", [box.organizationId, id, m.at]);
  return id;
}
