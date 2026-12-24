import { ChatLiveProvider } from "@/components/hub/czat/live";
import { HubNav } from "@/components/hub/nav";
import { HubProvider } from "@/components/hub/ui";
import { getDb } from "@/lib/db";
import { listChannels } from "@/lib/hub/czat/repository";
import { t } from "@/lib/i18n";
import { requireHub } from "@/lib/hub/session";
import pl from "@/messages/pl.json";

/** Закрытая часть Hub: без входа → /logowanie. Док слева (компьютер) или снизу (телефон). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const who = await requireHub();
  const { profile } = who;
  const channels = await listChannels(getDb(), who);
  return (
    <HubProvider undoLabel={t("hub.ui.undo")}>
      <ChatLiveProvider initial={channels}>
      <HubNav
        me={profile}
        labels={{
          main: t("hub.nav.main"),
          today: t("hub.nav.today"),
          clients: t("hub.nav.clients"),
          tasks: t("hub.nav.tasks"),
          mail: t("hub.nav.mail"),
          chat: t("hub.nav.chat"),
          chatNew: pl.hub.nav.chatNew,
          connections: t("hub.nav.connections"),
          profile: t("hub.nav.profile"),
          name: t("hub.name"),
          theme: t("hub.nav.theme"),
        }}
      />
      <main className="min-w-0 pb-[calc(92px+env(safe-area-inset-bottom))] md:pb-0 md:pl-[88px]">{children}</main>
      </ChatLiveProvider>
    </HubProvider>
  );
}
