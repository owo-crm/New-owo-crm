import { HubNav } from "@/components/hub/nav";
import { t } from "@/lib/i18n";
import { requireHub } from "@/lib/hub/session";

/** Закрытая часть Hub: без входа → /logowanie. Меню слева (компьютер) или снизу (телефон). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireHub();
  return (
    <div className="flex min-h-dvh">
      <HubNav
        me={profile}
        labels={{
          main: t("hub.nav.main"),
          today: t("hub.nav.today"),
          profile: t("hub.nav.profile"),
          name: t("hub.name"),
        }}
      />
      <main className="min-w-0 flex-1 pb-[calc(56px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
    </div>
  );
}
