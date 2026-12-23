import type { Metadata } from "next";
import { FolderPicker, Sidebar } from "@/components/hub/poczta/sidebar";
import { TemplatesView } from "@/components/hub/poczta/templates";
import { t } from "@/lib/i18n";
import { loadOverview } from "@/lib/hub/poczta/load";

export const metadata: Metadata = { title: t("hub.mail.templatesTitle") };

export default async function TemplatesPage() {
  const { counts, templates } = await loadOverview();
  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-2">
      <Sidebar active={{ page: "templates" }} counts={counts} templates={templates} />
      <div className="mb-3 lg:hidden">
        <FolderPicker active={{ page: "templates" }} counts={counts} templates={templates} />
      </div>
      <div className="hub-card grid min-h-0 overflow-hidden">
        <TemplatesView />
      </div>
    </div>
  );
}
