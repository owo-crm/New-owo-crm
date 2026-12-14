import { notFound } from "next/navigation";
import { z } from "zod";
import { LeadEditor } from "@/components/leads/lead-editor";
import { leadMailProblem } from "@/lib/mail/inbox-read";
import { listTemplates } from "@/lib/mailing/repository";
import { quickActions } from "@/lib/mailing/quick";
import { DocsPaymentsBlock } from "@/components/documents/docs-payments-block";
import { getLead, getLeadHistory, getLeadOptions, getLeads } from "@/lib/leads/queries";
import { parseLeadFilters } from "@/lib/leads/filters";
import { LeadRail } from "@/components/leads/lead-rail";
import { CompactNav } from "@/components/leads/compact-nav";
import { LiveUpdates } from "@/components/leads/live-updates";
import { withOrg } from "@/lib/db/user";
import { leadPayments, listDocuments } from "@/lib/documents/service";
import { loadPaymentPlan } from "@/lib/finance/payments";
import { LeadClientCard } from "@/components/agency/lead-client-card";
import { clientIdForLead } from "@/lib/agency/repository";
import { listAttachments } from "@/lib/documents/attachments";
import { requireOrganization } from "@/lib/auth/session";
import { warsawToday } from "@/lib/format";
import { isAgency, isCabinetUi } from "@/lib/presets";
import { LeadCard } from "@/components/cabinet/lead-card";
import { LeadFab } from "@/components/tasks/fab";
import {
  getAssignees,
  getLeadComments,
  getLeadTasks,
  getStageTemplates,
} from "@/lib/tasks/queries";
import { getCabinetLeadData } from "@/lib/cabinet/lead-page";
import { getLeadDetails } from "@/lib/agency/leads";
import { listServices } from "@/lib/agency/services";
import { getOrderFormData } from "@/lib/agency/repository";
import { getLeadIntake } from "@/lib/realestate/queries";
import { CloseLead } from "@/components/realestate/close-lead";
import { LeadIntakePanel } from "@/components/realestate/lead-intake";
export default async function LeadPage({ params, searchParams }: PageProps<"/leady/[id]">) {
  const { id } = await params;
  const { dokument } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const lead = await getLead(id);
  if (!lead) notFound();
  const session = await requireOrganization();
  // Kabinet OWO Ads i Adama: nowa karta klienta (oś etapów + zadania), bez bloków Barowo.
  if (isCabinetUi(session.organization.industryPreset)) {
    const agency = isAgency(session.organization.industryPreset);
    const agencyClient = await clientIdForLead(id);
    const [options, history, tasks, comments, team, templates, extra] = await Promise.all([
      getLeadOptions(),
      getLeadHistory(id),
      getLeadTasks(id),
      getLeadComments(id),
      getAssignees(),
      getStageTemplates(),
      getCabinetLeadData(id, agencyClient),
    ]);
    const [details, services, formData] = agency
      ? await Promise.all([getLeadDetails(id), listServices(), getOrderFormData()])
      : [null, [], null];
    const settings =
      details && formData
        ? {
            contactName: details.contactName ?? "",
            referredBy: details.referredBy ?? "",
            serviceIds: details.services.map((x) => x.service_id),
            budgetGrosze: details.monthlyBudgetGrosze,
            note: details.note ?? "",
            services: services
              .filter((x) => x.active)
              .map((x) => ({ id: x.id, name: x.name, system_key: x.system_key })),
            members: formData.members,
          }
        : null;
    const intake = !agency ? await getLeadIntake(id) : null;
    const templateCounts: Record<string, number> = {};
    for (const tpl of templates)
      templateCounts[tpl.stage_key] = (templateCounts[tpl.stage_key] ?? 0) + 1;
    return (
      <>
        <LeadCard
          lead={{
            id,
            version: lead.updated_at,
            name: lead.client_name,
            stageKey: lead.stage_key,
            phone: lead.phone_e164,
            email: lead.email,
            source: lead.source_label,
            city: lead.event_city,
            topic: lead.topic,
            budgetGrosze: lead.budget_grosze,
            message: lead.message,
            createdAt: lead.created_at,
            contactName: extra.contactName,
          }}
          stages={options.stages}
          entered={extra.entered}
          templateCounts={templateCounts}
          tasks={tasks}
          comments={comments}
          team={team}
          today={warsawToday()}
          orders={extra.orders}
          events={history.map((e) => ({
            id: e.id,
            type: e.type,
            payload: e.payload,
            created_at: e.created_at,
          }))}
          agency={agency}
          client={
            extra.client
              ? {
                  id: extra.client.id,
                  orgId: extra.client.client_org_id,
                  since: extra.client.started_at,
                  status: extra.client.status,
                  orgName: extra.client.org_name,
                }
              : null
          }
          settings={settings}
          canDelete={session.organization.role !== "member"}
          canDeleteCabinet={session.user.isPlatformAdmin}
          closer={
            !agency ? (
              <CloseLead
                leadId={id}
                closedKind={
                  options.stages.find((x) => x.key === lead.stage_key)?.kind === "won"
                    ? "won"
                    : options.stages.find((x) => x.key === lead.stage_key)?.kind === "lost"
                      ? "lost"
                      : null
                }
              />
            ) : null
          }
          intake={
            intake ? (
              <LeadIntakePanel
                intake={intake}
                className="bg-surface border-line rounded-[18px] border p-[22px]"
              />
            ) : null
          }
        />
        <LeadFab
          leadId={id}
          team={team}
          currentUserId={session.user.id}
          agencyClientId={agencyClient}
        />
        <LiveUpdates organizationId={lead.organization_id} />
      </>
    );
  }
  const [options, history, docs, agencyClient, files, rail, mailProblem, templates] =
    await Promise.all([
      getLeadOptions(),
      getLeadHistory(id),
      withOrg(async (tx, { organization }) => ({
        enabled: organization.documentEngine === "barowo",
        list: await listDocuments(tx, organization.id, id),
        payments: await leadPayments(tx, organization.id, id),
        plan: await loadPaymentPlan(tx, organization.id),
        agency: organization.industryPreset === "agency",
        preset: organization.industryPreset,
        // Карточки модулей показываем, только если модуль включён в абонементе.
        paymentsModule:
          organization.modules.includes("payments") &&
          organization.industryPreset !== "real-estate",
        documentsModule: organization.modules.includes("documents"),
        org: { documentEngine: organization.documentEngine, modules: organization.modules },
      })),
      clientIdForLead(id),
      listAttachments(id),
      getLeads(parseLeadFilters({})),
      leadMailProblem(id).catch(() => null),
      listTemplates("all"),
    ]);
  // Агентство: на этапе «Klient» (или если клиент уже заведён) — кнопка клиента агентства.
  const showAgency = docs.agency && (lead.stage_key === "client" || agencyClient !== null);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]" data-lead-split>
      <CompactNav />
      <LeadRail
        leads={rail.leads}
        stages={options.stages}
        currentId={id}
        now={new Date().toISOString()}
      />
      <div className="min-w-0">
        <LeadEditor
          lead={lead}
          serverNow={new Date().toISOString()}
          mailProblem={mailProblem}
          preset={docs.preset}
          stages={options.stages}
          team={options.team}
          history={history}
          agencyCard={showAgency ? <LeadClientCard leadId={id} clientId={agencyClient} /> : null}
          // Генерация оферты, договора и меню — кнопками в «Szybkie działania».
          quickActions={quickActions(templates, id, docs.org)}
          docsBlock={
            <DocsPaymentsBlock
              leadId={id}
              files={files}
              documents={docs.list}
              payments={docs.payments}
              plan={docs.plan}
              totalGrosze={lead.budget_grosze}
              showDocs={docs.documentsModule}
              showPayments={docs.paymentsModule}
              flash={typeof dokument === "string" ? dokument.slice(0, 60) : undefined}
            />
          }
        />
        <div className="mt-5">
          <LiveUpdates organizationId={lead.organization_id} />
        </div>
      </div>
    </div>
  );
}
