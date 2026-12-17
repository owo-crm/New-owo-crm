"use server";
import webpush from "web-push";
import { withOrg } from "@/lib/db/user";
import { vapidKeys } from "@/lib/notify/vapid";

/** Диагностика уведомлений в CRM: тестовая отправка на устройства пользователя и журнал последних доставок. */
export async function crmPushTest(): Promise<{ error?: string; info?: string }> {
  const vapid = await vapidKeys();
  if (!vapid.publicKey || !vapid.privateKey) return { error: "Brak kluczy VAPID na serwerze." };
  try {
    const subs = await withOrg((tx, { user, organization }) =>
      tx
        .query<{ endpoint: string; keys: { p256dh: string; auth: string } }>(
          "select endpoint, keys from public.push_subscriptions where organization_id=$1 and user_id=$2",
          [organization.id, user.id],
        )
        .then((r) => r.rows),
    );
    if (!subs.length) return { error: "Brak zapisanych urządzeń — włącz powiadomienia jeszcze raz." };
    const payload = JSON.stringify({ title: "Test AWK", body: "Powiadomienia działają ✅", icon: "/crm-icon-192.png", tag: "awk-test", url: "/crm/leady" });
    const results = await Promise.all(
      subs.map((s) =>
        webpush
          .sendNotification(s, payload, { TTL: 60, timeout: 8000, vapidDetails: { subject: vapid.subject, publicKey: vapid.publicKey!, privateKey: vapid.privateKey! } })
          .then(() => "ok")
          .catch((e: { statusCode?: number; body?: string; message?: string }) => `błąd ${e.statusCode ?? ""} ${(e.body || e.message || "").slice(0, 120)}`.trim()),
      ),
    );
    const ok = results.filter((r) => r === "ok").length;
    const host = (u: string) => new URL(u).hostname;
    return ok
      ? { info: `Wysłano na ${ok} z ${subs.length} urządzeń (${subs.map((s) => host(s.endpoint)).join(", ")}).` }
      : { error: `Nie wysłano: ${results.join("; ")}` };
  } catch (e) {
    return { error: `Błąd: ${(e as Error).message.slice(0, 120)}` };
  }
}

export type PushLogRow = { kind: string; status: string; error: string | null; created_at: string; client_name: string | null };
export async function crmPushLog(): Promise<PushLogRow[]> {
  return withOrg((tx, { user, organization }) =>
    tx
      .query<PushLogRow>(
        `select d.kind, d.status, d.error, d.created_at, l.client_name from public.notification_deliveries d
           left join public.leads l on l.organization_id=d.organization_id and l.id=d.lead_id
          where d.organization_id=$1 and d.user_id=$2 and d.channel='push' order by d.created_at desc limit 6`,
        [organization.id, user.id],
      )
      .then((r) => r.rows),
  );
}
