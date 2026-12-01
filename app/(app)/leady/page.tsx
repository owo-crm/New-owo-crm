import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/app-shell/page";
import { buttonVariants } from "@/components/ui/button";
import { LeadFiltersForm } from "@/components/leads/lead-filters";
import { Kanban } from "@/components/leads/kanban";
import { LeadList } from "@/components/leads/lead-list";
import { LiveUpdates } from "@/components/leads/live-updates";
import { LeadViewTabs } from "@/components/leads/view-tabs";
import { requireOrganization } from "@/lib/auth/session";
import { getLeadOptions, getLeads, getStageCounts } from "@/lib/leads/queries";
import { leadPageUrl, parseLeadFilters } from "@/lib/leads/filters";
import { t } from "@/lib/i18n";
import { isCabinetUi } from "@/lib/presets";
import { warsawToday } from "@/lib/format";
import { CabHead } from "@/components/cabinet/head";
import { CabLeadsList } from "@/components/cabinet/leads-list";
import { getCabinetLeads } from "@/lib/cabinet/queries";
export const metadata: Metadata = { title: t("nav.leads") };
export default async function Page({ searchParams }: PageProps<"/leady">) {
  const { organization } = await requireOrganization();
  const sp = await searchParams;
  // Kabinet OWO Ads i Adama: lista z etapem i najbliższym zadaniem (prototyp).
  if (isCabinetUi(organization.industryPreset)) {
    const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
    const stage =
      typeof sp.stage === "string" && /^[a-z][a-z0-9_]{0,49}$/.test(sp.stage) ? sp.stage : null;
    const [leads, options, counts] = await Promise.all([
      getCabinetLeads(q, stage),
      getLeadOptions(),
      getStageCounts(),
    ]);
    const total = Object.entries(counts).reduce((n, [k, v]) => (k === "spam" ? n : n + v), 0);
    return (
      <>
        <CabHead
          title={t("nav.leads")}
          subtitle={t("cab.leadsSub", { count: total })}
          aside={<LiveUpdates organizationId={organization.id} />}
        />
        <CabLeadsList
          leads={leads}
          stages={options.stages}
          counts={counts}
          stage={stage}
          q={q}
          today={warsawToday()}
        />
      </>
    );
  }
  const filters = parseLeadFilters(sp);
  const [{ leads, total }, options, counts] = await Promise.all([
    getLeads(filters),
    getLeadOptions(),
    getStageCounts(),
  ]);
  const now = new Date().toISOString();
  return (
    <>
      {/* Крупный заголовок как в мобильном макете (решение 048). */}
      <header className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[30px] leading-tight font-bold tracking-tight">{t("nav.leads")}</h1>
          <p className="text-ink-soft text-[13px]">{t("leads.count", { count: total })}</p>
        </div>
        <LiveUpdates organizationId={organization.id} />
      </header>
      <div className="mb-4">
        <LeadViewTabs
          current={filters.view === "board" ? "board" : "list"}
          listHref={leadPageUrl({ ...filters, view: "list" }, 1)}
          boardHref={leadPageUrl({ ...filters, view: "board" }, 1)}
          calendar={organization.modules.includes("calendar")}
        />
      </div>
      <LeadFiltersForm
        key={JSON.stringify(filters)}
        filters={filters}
        options={options}
        counts={counts}
      />
      {filters.view === "board" ? (
        <Kanban leads={leads} stages={options.stages} total={total} />
      ) : leads.length ? (
        <LeadList leads={leads} stages={options.stages} team={options.team} now={now} />
      ) : (
        <EmptyState
          icon={Inbox}
          title={t(
            Object.entries(filters).some(
              ([key, value]) => key !== "page" && key !== "view" && Boolean(value),
            )
              ? "leads.noResults"
              : "leads.emptyTitle",
          )}
          text={t("leads.emptyText")}
          action={
            <Link href="/leady" className={buttonVariants({ variant: "secondary" })}>
              {t("leads.clear")}
            </Link>
          }
        />
      )}
      <nav
        aria-label={t("leads.pagination")}
        className="mt-5 flex items-center justify-between gap-3 text-sm"
      >
        <span className="text-ink-soft">{t("leads.page", { page: filters.page })}</span>
        <div className="flex gap-2">
          {filters.page > 1 ? (
            <Link
              href={leadPageUrl(filters, filters.page - 1)}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("leads.previous")}
            </Link>
          ) : null}
          {filters.page * 50 < total ? (
            <Link
              href={leadPageUrl(filters, filters.page + 1)}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("leads.next")}
            </Link>
          ) : null}
        </div>
      </nav>
    </>
  );
}
