import Link from "next/link";
import { Card, PageHeader } from "@/components/app-shell/page";
import { NotificationPreferences } from "@/components/notifications/preferences";
import { PushManager } from "@/components/notifications/push-manager";
import { vapidPublicKey } from "@/lib/notify/vapid";
import { withOrg } from "@/lib/db/user";
import { t } from "@/lib/i18n";
export default async function NotificationSettingsPage() {
  const data = await withOrg(async (tx, { user, organization }) => {
    const { rows } = await tx.query<{ channel: "push" | "email"; enabled: boolean }>(
      "select channel,enabled from public.notification_settings where organization_id=$1 and user_id=$2 and channel<>'telegram'",
      [organization.id, user.id],
    );
    return rows;
  });
  return (
    <div className="max-w-2xl">
      <PageHeader
        back={{ href: "/ustawienia", label: t("nav.settings") }}
        title={t("settings.notifications")}
      />
      <Card title={t("pwa.pushTitle")} className="mb-5">
        <PushManager
          publicKey={await vapidPublicKey()}
          enabled={process.env.OUTBOUND_NOTIFICATIONS_ENABLED === "true"}
        />
      </Card>
      <Card>
        <NotificationPreferences initial={data ?? []} />
        <Link href="/zainstaluj" className="mt-6 inline-flex min-h-11 items-center underline">
          {t("pwa.title")}
        </Link>
      </Card>
    </div>
  );
}
