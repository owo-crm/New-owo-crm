import type { Metadata } from "next";
import pl from "@/messages/pl.json";
import { MailProvider } from "@/components/hub/poczta/context";
import { AutoRefresh } from "@/components/hub/poczta/auto-refresh";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { loadOverview } from "@/lib/hub/poczta/load";
import { listMailClients, listTemplates } from "@/lib/hub/poczta/repository";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import "./poczta.css";

export const metadata: Metadata = { title: t("hub.nav.mail") };

/** Общее для списка писем и шаблонов: ящики, команда, клиенты, шаблоны и тексты. */
export default async function MailLayout({ children }: LayoutProps<"/poczta">) {
  const { userId, organizationId, profile } = await requireHub();
  const db = getDb();
  const [team, clients, templates, { boxes }] = await Promise.all([
    listTeam(db, userId, organizationId),
    listMailClients(db, userId, organizationId),
    listTemplates(db, userId, organizationId),
    loadOverview(),
  ]);
  const demo = boxes.some((b) => b.provider === "demo");
  const idle = boxes.every((b) => b.provider === "none" || b.provider === "resend");
  const live = boxes.some((b) => b.provider === "zoho" || b.provider === "resend");
  return (
    <MailProvider
      value={{
        copy: pl.hub.mail, ui: pl.hub.ui, me: profile, team, clients, templates, boxes, now: new Date().toISOString(),
        signature: { phone: t("hub.signature.phone"), title: t("hub.signature.title"), cities: t("hub.signature.cities") },
      }}
    >
      <div className="flex flex-col gap-2 px-4 pt-4 lg:h-dvh lg:p-3 lg:pl-0">
        {children}
        {live && <AutoRefresh />}
        {(demo || idle) && (
          <p className="flex-none text-center text-[12.5px] text-ink-faint">{demo ? t("hub.mail.demo") : t("hub.mail.notConnected")}</p>
        )}
      </div>
    </MailProvider>
  );
}
