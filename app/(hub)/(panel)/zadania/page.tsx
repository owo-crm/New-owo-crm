import type { Metadata } from "next";
import { TasksPage } from "@/components/hub/tasks/tasks-page";
import { getDb } from "@/lib/db";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import { listBoardTasks, listTaskClients } from "@/lib/hub/tasks-repository";
import { parseTaskQuery, warsawToday } from "@/lib/hub/tasks";
import { t } from "@/lib/i18n";
import pl from "@/messages/pl.json";
import "./zadania.css";

export const metadata: Metadata = { title: t("hub.nav.tasks") };

export default async function Page({ searchParams }: PageProps<"/zadania">) {
  const { userId, organizationId } = await requireHub();
  const db = getDb();
  const initial = parseTaskQuery(await searchParams);
  const [tasks, team, clients] = await Promise.all([
    listBoardTasks(db, userId, organizationId, initial.open),
    listTeam(db, userId, organizationId),
    listTaskClients(db, userId, organizationId),
  ]);
  return (
    <TasksPage
      tasks={tasks}
      team={team}
      clients={clients}
      me={userId}
      today={warsawToday()}
      initial={initial}
      copy={pl.hub.tasks}
      ui={pl.hub.ui}
    />
  );
}
