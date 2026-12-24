import type { Metadata } from "next";
import { BuildClients, type BuildChip, type BuildRow } from "@/components/hub/poczta/build-list";
import { BuildReport } from "@/components/hub/poczta/build-report";
import { Sidebar } from "@/components/hub/poczta/sidebar";
import { Empty } from "@/components/hub/ui";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { loadOverview } from "@/lib/hub/poczta/load";
import { groupReports, sentReport } from "@/lib/hub/poczta/reports";
import { listReports } from "@/lib/hub/poczta/repository";
import { warsawDay } from "@/lib/hub/poczta/time";
import { listTeam } from "@/lib/hub/repository";
import { reportLetter } from "@/lib/hub/raporty/letter";
import { gaps, hasNumbers, pdfSources, shiftPeriod, isOver } from "@/lib/hub/raporty/report";
import { listReportViews, type ReportView } from "@/lib/hub/raporty/repository";
import { requireHub } from "@/lib/hub/session";
import { readTarget } from "./params";

export const metadata: Metadata = { title: t("hub.mail.build.title") };

function chipOf(v: ReportView, elsewhere: boolean): BuildChip {
  if (v.status === "sent") return v.bounced ? "bounced" : "sent";
  if (v.status !== "draft") return v.status;
  if (elsewhere) return "elsewhere";
  if (!hasNumbers(v.data)) return "empty";
  if (gaps(v.data).some((s) => s.problem !== "notConnected")) return "incomplete";
  return v.recipients.some((r) => r.on) ? "ready" : "recipients";
}

/** Подготовка рапортов: слева клиенты с состоянием за период, справа данные, несколько слов и само письмо. */
export default async function BuildPage({ searchParams }: PageProps<"/poczta/raport">) {
  const who = await requireHub();
  const p = await searchParams;
  const today = warsawDay(new Date());
  const { kind, period, clientId } = readTarget((key) => p[key], today);
  const db = getDb();
  const [{ counts, templates }, views, mails, team] = await Promise.all([
    loadOverview(),
    listReportViews(db, who, period),
    listReports(db, who.userId, who.organizationId),
    listTeam(db, who.userId, who.organizationId),
  ]);
  const timeline = groupReports(mails, today);
  // Рапорт за этот же период мог уйти не отсюда: предупреждаем, чтобы клиент не получил второй.
  const other = (v: ReportView) => (v.status === "sent" ? null : sentReport(timeline, v.client.id, period, v.threadId));
  const rows: BuildRow[] = views.map((v) => ({ id: v.client.id, name: v.client.name, chip: chipOf(v, Boolean(other(v))), auto: v.client.autoBy !== null }));
  const chosen = views.find((v) => v.client.id === clientId);
  // На компьютере место справа есть всегда: пока никого не выбрали, открыт первый, кому есть что отправить.
  const view = chosen ?? views.find((v) => v.client.id === (rows.find((r) => r.chip === "ready") ?? rows[0])?.id);
  const next = shiftPeriod(period, kind, 1);
  const signer = (view?.status === "sent" && team.find((x) => x.userId === view.sentBy)) || who.profile;
  const letter = view && reportLetter({ data: view.data, clientName: view.client.name, note: view.note, recipients: view.recipients.filter((r) => r.on), profile: signer, assets: "/hub" });

  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-2">
      <Sidebar active={{ folder: "raporty" }} counts={counts} templates={templates} />
      <div className="hub-card min-h-0 overflow-hidden lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className={`min-h-0 min-w-0 lg:grid lg:grid-cols-1 lg:border-r lg:border-line ${chosen ? "hidden" : "grid"}`}>
          <BuildClients
            rows={rows} current={view?.client.id} kind={kind} period={period}
            previous={shiftPeriod(period, kind, -1).from} next={isOver(next, today) ? next.from : null}
          />
        </div>
        {view && letter ? (
          <div className={`min-h-0 min-w-0 lg:grid lg:grid-cols-1 ${chosen ? "grid" : "hidden"}`}>
            <BuildReport
              key={`${view.client.id}${kind}${period.from}`} view={view} kind={kind} subject={letter.subject} letter={letter.html}
              files={pdfSources(view.data)} elsewhere={other(view)}
            />
          </div>
        ) : (
          <div className="hidden place-items-center lg:grid"><Empty title={t("hub.mail.build.noClients")} text={t("hub.mail.build.noClientsText")} /></div>
        )}
      </div>
    </div>
  );
}
