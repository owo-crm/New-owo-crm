import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell/page";
import { StageConfig } from "@/components/tasks/stage-config";
import { requireOrganization } from "@/lib/auth/session";
import { getLeadOptions } from "@/lib/leads/queries";
import { isCabinetUi } from "@/lib/presets";
import { getAssignees, getStageTemplates } from "@/lib/tasks/queries";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("tasks.cfg.title") };

/** Etapy lejka i szablony zadań kabinetu agencji. Zmiany: owner/admin (pilnuje baza). */
export default async function StagesPage() {
  const { organization } = await requireOrganization();
  if (!isCabinetUi(organization.industryPreset)) notFound();
  const [options, templates, team] = await Promise.all([
    getLeadOptions(),
    getStageTemplates(),
    getAssignees(),
  ]);
  const admin = ["owner", "admin"].includes(organization.role);
  return (
    <>
      <PageHeader
        back={{ href: "/ustawienia", label: t("settings.title") }}
        title={t("tasks.cfg.title")}
        subtitle={t("tasks.cfg.intro")}
      />
      {admin ? null : (
        <p className="text-ink-soft mb-4 text-[13.5px]">{t("tasks.cfg.adminOnly")}</p>
      )}
      <StageConfig stages={options.stages} templates={templates} team={team} />
    </>
  );
}
