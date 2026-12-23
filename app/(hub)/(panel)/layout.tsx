import { HubNav } from "@/components/hub/nav";
import { HubProvider } from "@/components/hub/ui";
import { t } from "@/lib/i18n";
import { requireHub } from "@/lib/hub/session";

/** Закрытая часть Hub: без входа → /logowanie. Док слева (компьютер) или снизу (телефон). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireHub();
  return (
    <HubProvider undoLabel={t("hub.ui.undo")}>
      <HubNav
        me={profile}
        labels={{
          main: t("hub.nav.main"),
          today: t("hub.nav.today"),
          clients: t("hub.nav.clients"),
          tasks: t("hub.nav.tasks"),
          mail: t("hub.nav.mail"),
          connections: t("hub.nav.connections"),
          profile: t("hub.nav.profile"),
          name: t("hub.name"),
          theme: t("hub.nav.theme"),
        }}
      />
      <main className="min-w-0 pb-[calc(92px+env(safe-area-inset-bottom))] md:pb-0 md:pl-[88px]">{children}</main>
    </HubProvider>
  );
}
