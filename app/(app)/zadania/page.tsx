import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabHead } from "@/components/cabinet/head";
import { TaskBoard } from "@/components/cabinet/task-board";
import { requireOrganization } from "@/lib/auth/session";
import { warsawToday } from "@/lib/format";
import { isCabinetUi } from "@/lib/presets";
import { getAssignees, getOpenComments, getOpenTasks } from "@/lib/tasks/queries";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("nav.tasks") };

/** Zadania zespołu: wszystkie otwarte zadania przy klientach (kabinet OWO Ads / Adama). */
export default async function TasksPage() {
  const { organization } = await requireOrganization();
  if (!isCabinetUi(organization.industryPreset)) notFound();
  const [tasks, team, comments] = await Promise.all([
    getOpenTasks(),
    getAssignees(),
    getOpenComments(),
  ]);
  return (
    <>
      <CabHead title={t("cab.tasksTitle")} subtitle={t("cab.tasksSub")} />
      <TaskBoard
        tasks={tasks}
        team={team}
        today={warsawToday()}
        comments={comments}
        mode="buckets"
      />
    </>
  );
}
