import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ClientsView } from "@/components/hub/klienci/clients-view";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { listClients } from "@/lib/hub/clients-repository";
import { CLIENTS_VIEW_COOKIE } from "@/lib/hub/look";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import pl from "@/messages/pl.json";

export const metadata: Metadata = { title: t("hub.clients.title") };

export default async function ClientsPage() {
  const who = await requireHub();
  const [clients, team, store] = await Promise.all([
    listClients(getDb(), who),
    listTeam(getDb(), who.userId, who.organizationId),
    cookies(),
  ]);
  return (
    <ClientsView
      clients={clients}
      team={team}
      me={who.userId}
      now={new Date().toISOString()}
      layout={store.get(CLIENTS_VIEW_COOKIE)?.value === "list" ? "list" : "cards"}
      copy={pl.hub.clients}
      ui={pl.hub.ui}
    />
  );
}
