import type { Metadata } from "next";
import { BoxesView, type ConnectResult } from "@/components/hub/poczta/boxes";
import { FolderPicker, Sidebar } from "@/components/hub/poczta/sidebar";
import { t } from "@/lib/i18n";
import { loadOverview } from "@/lib/hub/poczta/load";
import { zohoConfigured } from "@/lib/hub/poczta/zoho";
import { mailKeyStatus } from "@/lib/mail/secret";
import pl from "@/messages/pl.json";

export const metadata: Metadata = { title: t("hub.mail.boxes.title") };

export default async function BoxesPage({ searchParams }: PageProps<"/poczta/skrzynki">) {
  const [{ counts, templates }, { zoho }] = await Promise.all([loadOverview(), searchParams]);
  const result = typeof zoho === "string" && Object.hasOwn(pl.hub.mail.boxes.results, zoho) ? (zoho as ConnectResult) : null;
  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-2">
      <Sidebar active={{ page: "boxes" }} counts={counts} templates={templates} />
      <div className="mb-3 lg:hidden">
        <FolderPicker active={{ page: "boxes" }} counts={counts} templates={templates} />
      </div>
      <div className="hub-card grid min-h-0 overflow-hidden">
        <BoxesView ready={zohoConfigured(process.env) && mailKeyStatus() === "ok"} result={result} />
      </div>
    </div>
  );
}
