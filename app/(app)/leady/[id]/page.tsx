import { notFound } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n";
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
import { LeadJourney } from "@/components/tasks/lead-journey";
import { LeadFab } from "@/components/tasks/fab";
import { getAssignees, getLeadTasks } from "@/lib/tasks/queries";
export default async function LeadPage({ params, searchParams }: PageProps<"/leady/[id]">) {
  const { id } = await params;
  const { dokument } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const lead = await getLead(id);
  if (!lead) notFound();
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
        paymentsModule: organization.modules.includes("payments"),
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
  const isAgencyOrg = docs.agency;
  const [journeyTasks, assignees, session] = isAgencyOrg
    ? await Promise.all([getLeadTasks(id), getAssignees(), requireOrganization()])
    : [[], [], null];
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
          journey={
            isAgencyOrg && session ? (
              <div className="mb-4">
                <LeadJourney
                  leadId={id}
                  version={lead.updated_at}
                  stageKey={lead.stage_key}
                  stages={options.stages}
                  tasks={journeyTasks}
                  team={assignees}
                  today={warsawToday()}
                />
                <LeadFab
                  leadId={id}
                  team={assignees}
                  currentUserId={session.user.id}
                  agencyClientId={agencyClient}
                />
              </div>
            ) : null
          }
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
              emptyHint={isAgencyOrg ? t("docs.emptyAgency") : undefined}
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
