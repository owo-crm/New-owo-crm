import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, Hourglass, Inbox, Trophy } from "lucide-react";
import { StatCards } from "@/components/app-shell/stat-cards";
import { Card, PageHeader } from "@/components/app-shell/page";
import { LiveUpdates } from "@/components/leads/live-updates";
import { buttonVariants } from "@/components/ui/button";
import { RankedBars, StackedBars } from "@/components/charts/bars";
import { getTopicStats, getWorkQueue } from "@/lib/leads/dashboard";
import { getLeadOptions } from "@/lib/leads/queries";
import { isAgency, isCabinetUi, isRealEstate } from "@/lib/presets";
import Link2 from "next/link";
import { AgencyBrain } from "@/components/agency/brain";
import { CabHead } from "@/components/cabinet/head";
import { TodoRow, WeekBars } from "@/components/cabinet/dashboard";
import { getCabinetLeads, getDashboard } from "@/lib/cabinet/queries";
import { getAgentDash } from "@/lib/realestate/queries";
import { ageText } from "@/lib/cabinet/age";
import { Phone } from "lucide-react";
import { bucketOf, warsawDay } from "@/lib/tasks/logic";
import { warsawToday } from "@/lib/format";
import { getDashboardCharts } from "@/lib/leads/charts";
import { requireOrganization } from "@/lib/auth/session";
import { plDate, plDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: t("nav.dashboard") };

export default async function TodayPage({ searchParams }: PageProps<"/dzisiaj">) {
  const { organization, user } = await requireOrganization();
  if (isCabinetUi(organization.industryPreset))
    return (
      <CabinetDashboard
        agency={isAgency(organization.industryPreset)}
        name={(user.fullName || user.email).split(" ")[0]}
        orgId={organization.id}
        month={(await searchParams).m}
      />
    );
  const realEstate = isRealEstate(organization.industryPreset);
  const [q, charts, topics] = await Promise.all([
    getWorkQueue(),
    getDashboardCharts(),
    realEstate ? getTopicStats() : Promise.resolve([]),
  ]);
  // Месяц в подписи столбика: «11.26» короче любого названия и не ломает вёрстку.
  const shortMonth = (m: string) => `${m.slice(5)}.${m.slice(2, 4)}`;

  const stats = [
    {
      value: String(q.waiting_count),
      label: t("today.statWaiting"),
      urgent: q.waiting_count > 0,
      icon: Hourglass,
      tone: "var(--urgent)",
    },
    { value: String(q.month_leads), label: t("today.statMonth"), icon: Inbox, tone: "var(--hold)" },
    { value: String(q.month_won), label: t("today.statWon"), icon: Trophy, tone: "var(--ok)" },
  ];

  return (
    <>
      <PageHeader
        title={t("nav.dashboard")}
        subtitle={t("today.hello")}
        aside={<LiveUpdates organizationId={organization.id} />}
      />

      <StatCards items={stats} />

      <div className="gap-5 lg:columns-2 [&>*]:mb-5 [&>*]:break-inside-avoid">
        <Card title={t("today.chartFlow")}>
          <StackedBars
            rows={charts.months.map((m) => ({
              label: shortMonth(m.month),
              values: { won: m.won, rest: m.leads - m.won },
            }))}
            series={[
              {
                key: "won",
                label: t(realEstate ? "today.reFlowWon" : "today.chartFlowWon"),
                color: "var(--accent)",
              },
              {
                key: "rest",
                label: t(realEstate ? "today.reFlowRest" : "today.chartFlowLeads"),
                color: "color-mix(in oklab, var(--accent) 22%, var(--surface))",
              },
            ]}
            empty={t("today.chartEmpty")}
          />
        </Card>

        {realEstate ? (
          <>
            <Card title={t("today.reWaiting")}>
              {q.waiting.length === 0 ? (
                <p className="text-ink-soft text-sm">{t("today.reWaitingEmpty")}</p>
              ) : (
                <ul className="divide-line divide-y">
                  {q.waiting.slice(0, 8).map((l) => (
                    <li key={l.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <Hourglass className="text-urgent size-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/leady/${l.id}`}
                          className="truncate font-semibold hover:underline"
                        >
                          {l.client_name}
                        </Link>
                        <p className="text-ink-soft truncate text-[13px]">
                          {plDateTime(l.created_at)} · {l.source_label}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={t("today.reTasks")}>
              {q.tasks.length === 0 ? (
                <p className="text-ink-soft text-sm">{t("today.reTasksEmpty")}</p>
              ) : (
                <ul className="divide-line divide-y">
                  {q.tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <CalendarDays className="text-ink-faint size-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{task.title || task.client_name}</p>
                        <p className="text-ink-soft truncate text-[13px]">
                          {plDateTime(task.due_at)} · {task.client_name}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={t("today.reTopics")}>
              <RankedBars
                rows={topics.map((x) => ({
                  label: x.topic ?? t("today.reNoTopic"),
                  value: x.leads,
                }))}
                color="var(--accent)"
                empty={t("today.chartEmpty")}
              />
            </Card>
          </>
        ) : (
          <>
            <Card>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-[15px] font-semibold">{t("today.upcomingTitle")}</h2>
                {organization.modules.includes("calendar") ? (
                  <Link
                    href="/kalendarz"
                    className="text-ink-soft hover:text-ink text-xs font-semibold"
                  >
                    {t("today.upcomingAll")}
                  </Link>
                ) : null}
              </div>
              {q.upcoming.length === 0 ? (
                <p className="text-ink-soft text-sm">{t("today.upcomingEmpty")}</p>
              ) : (
                <ul className="divide-line divide-y">
                  {q.upcoming.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <CalendarDays
                        className={cn(
                          "size-4 shrink-0",
                          e.confirmed ? "text-ok" : "text-ink-faint",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/leady/${e.id}`}
                          className="truncate font-semibold hover:underline"
                        >
                          {e.client_name}
                        </Link>
                        <p className="text-ink-soft truncate text-[13px]">
                          {plDate(e.event_date)}
                          {[e.event_type, e.event_city].filter(Boolean).length
                            ? ` · ${[e.event_type, e.event_city].filter(Boolean).join(" · ")}`
                            : ""}
                        </p>
                      </div>
                      <span className={e.confirmed ? "badge badge-won" : "badge badge-open"}>
                        {t(e.confirmed ? "today.confirmed" : "today.planned")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={t("today.chartAhead")}>
              <StackedBars
                rows={charts.ahead.map((m) => ({
                  label: shortMonth(m.month),
                  values: { confirmed: m.confirmed, tentative: m.tentative },
                }))}
                series={[
                  { key: "confirmed", label: t("today.chartConfirmed"), color: "var(--ok)" },
                  {
                    key: "tentative",
                    label: t("today.chartTentative"),
                    color: "color-mix(in oklab, var(--ok) 24%, var(--surface))",
                  },
                ]}
                empty={t("today.chartEmpty")}
              />
            </Card>
          </>
        )}

        <Card title={t("today.chartSources")}>
          <RankedBars
            rows={charts.sources.map((s) => ({ label: s.source, value: s.leads }))}
            color="var(--accent)"
            empty={t("today.chartEmpty")}
          />
        </Card>

        {!q.form_connected ? (
          <Card title={t("today.setupTitle")}>
            <ul className="grid gap-2">
              {[
                ["/ustawienia/zrodla", "today.setupForm"],
                ["/ustawienia/zespol", "today.setupTeam"],
                ["/ustawienia/import", "today.setupImport"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="hover:bg-surface-2 -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-semibold"
                  >
                    <Check className="text-ink-faint size-4" />
                    {t(label as "today.setupForm")}
                    <ArrowRight className="text-ink-faint ml-auto size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
      <div className="mt-5 sm:hidden">
        <Link href="/leady/nowy" className={buttonVariants({ variant: "secondary" })}>
          {t("leads.addLead")}
        </Link>
      </div>
    </>
  );
}

const zl = (g: number) => `${Math.round(g / 100).toLocaleString("pl-PL")} zł`;
const WEEKDAY = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const MONTH = [
  "stycznia",
  "lutego",
  "marca",
  "kwietnia",
  "maja",
  "czerwca",
  "lipca",
  "sierpnia",
  "września",
  "października",
  "listopada",
  "grudnia",
];

/** Pulpit kabinetu OWO Ads / Adama (prototyp): kafelki, zadania na teraz, tydzień, nowe leady, spotkania. */
async function CabinetDashboard({
  agency,
  name,
  orgId,
  month,
}: {
  agency: boolean;
  name: string;
  orgId: string;
  month?: string | string[];
}) {
  const [d, newest, options, agent] = await Promise.all([
    getDashboard(),
    getCabinetLeads("", null),
    getLeadOptions(),
    agency ? Promise.resolve(null) : getAgentDash(),
  ]);
  const today = warsawToday();
  const date = new Date(`${today}T12:00:00Z`);
  const dueText = (iso: string) => {
    const diff = Math.round((Date.parse(warsawDay(iso)) - Date.parse(today)) / 86400000);
    if (diff === 0) return t("tasks.dueToday");
    if (diff === 1) return t("tasks.dueTomorrow");
    if (diff === -1) return t("tasks.dueYesterday");
    if (diff < -1) return t("tasks.daysAgo", { count: -diff });
    const [, m, dd] = warsawDay(iso).split("-");
    return `${dd}.${m}`;
  };
  const tiles = agent
    ? [
        {
          label: t("cab.tileCallback"),
          value: String(agent.callback.length),
          sub: t("cab.tileCallbackSub"),
          red: agent.callback.length > 0,
        },
        {
          label: t("cab.tileOverdue"),
          value: String(d.overdue),
          sub: t("cab.tileOverdueSub"),
          red: d.overdue > 0,
        },
        { label: t("cab.tileLeads"), value: String(d.newLeads7), sub: t("cab.tileLeadsAgentSub") },
        {
          label: t("cab.tileWon"),
          value: String(agent.wonMonth),
          sub:
            agent.commissionMonthGrosze > 0 ? zl(agent.commissionMonthGrosze) : t("cab.tileWonSub"),
        },
      ]
    : [
        { label: t("cab.tileLeads"), value: String(d.newLeads7), sub: t("cab.tileLeadsSub") },
        {
          label: t("cab.tileOverdue"),
          value: String(d.overdue),
          sub: t("cab.tileOverdueSub"),
          red: d.overdue > 0,
        },
        { label: t("cab.tileClients"), value: String(d.clients), sub: t("cab.tileClientsSub") },
        { label: t("cab.tileSpend"), value: zl(d.adSpendGrosze), sub: t("cab.tileSpendSub") },
      ];
  const todayIdx = (date.getUTCDay() + 6) % 7;
  return (
    <>
      <CabHead
        eyebrow={t(agency ? "cab.agencyCrumb" : "cab.agentCrumb")}
        title={t("cab.hello", { name })}
        subtitle={t("cab.helloSub", {
          day: `${WEEKDAY[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTH[date.getUTCMonth()]}`,
          count: d.todo.filter((x) => bucketOf(x.due_at, today) !== "later").length,
        })}
        aside={<LiveUpdates organizationId={orgId} />}
      />
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="bg-surface border-line rounded-2xl border px-5 py-[18px]">
            <small className="text-ink-soft text-[12.5px]">{x.label}</small>
            <b
              className={`mt-1.5 block font-serif text-[34px] leading-[1.1] font-medium ${x.red ? "text-urgent" : ""}`}
            >
              {x.value}
            </b>
            <small className="text-ink-soft text-[12.5px]">{x.sub}</small>
          </div>
        ))}
      </div>
      {agent && agent.sources.length ? (
        <section
          className="bg-surface border-line mt-4 rounded-[18px] border p-5"
          aria-label={t("cab.sourcesTitle")}
        >
          <h2 className="font-serif text-[17px] font-semibold">{t("cab.sourcesTitle")}</h2>
          <ul className="mt-3 grid gap-2.5">
            {agent.sources.map((x) => (
              <li
                key={x.label}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-[13.5px]"
              >
                <span className="truncate">{x.label}</span>
                <span className="text-ink-soft text-right">
                  <b className="text-ink">{x.leads}</b> {t("cab.sourcesLeads")}
                  {x.won ? ` · ${x.won} ${t("cab.sourcesWon")}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {agent ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
          <section
            className="bg-surface border-line rounded-[18px] border p-5"
            aria-label={t("cab.callbackTitle")}
          >
            <h2 className="font-serif text-[17px] font-semibold">{t("cab.callbackTitle")}</h2>
            {agent.callback.length === 0 ? (
              <p className="text-ink-soft mt-2 text-[13.5px]">{t("cab.callbackEmpty")}</p>
            ) : (
              <ul className="mt-2">
                {agent.callback.map((c) => (
                  <li
                    key={c.id}
                    className="border-line flex items-center gap-3 border-b py-3 last:border-0"
                  >
                    <Link2 href={`/leady/${c.id}`} className="min-w-0 flex-1">
                      <b className="block truncate text-[14px]">{c.name}</b>
                      <span className="text-ink-faint block truncate text-[12.5px]">
                        {[c.topic, ageText(c.created_at)].filter(Boolean).join(" · ")}
                      </span>
                    </Link2>
                    {c.phone ? (
                      <a
                        href={`tel:${c.phone}`}
                        aria-label={t("cab.call")}
                        className="bg-ink text-bg inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold"
                      >
                        <Phone className="size-4" aria-hidden />
                        {t("cab.call")}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section
            className="bg-surface border-line rounded-[18px] border p-5"
            aria-label={t("cab.funnelTitle")}
          >
            <h2 className="font-serif text-[17px] font-semibold">{t("cab.funnelTitle")}</h2>
            <ul className="mt-3 grid gap-2.5">
              {agent.funnel.map((f) => {
                const max = Math.max(1, ...agent.funnel.map((x) => x.n));
                return (
                  <li
                    key={f.key}
                    className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3 text-[13px]"
                  >
                    <Link2
                      href={`/leady?stage=${f.key}`}
                      className="text-ink-soft truncate hover:underline"
                    >
                      {f.label}
                    </Link2>
                    <i className="bg-surface-2 block h-2.5 overflow-hidden rounded-full">
                      <b
                        className="bg-accent block h-full rounded-full"
                        style={{ width: `${(f.n / max) * 100}%` }}
                      />
                    </i>
                    <span className="text-right font-semibold">{f.n}</span>
                  </li>
                );
              })}
            </ul>
            {agent.lostMonth > 0 ? (
              <p className="text-ink-faint mt-4 text-[12.5px]">
                {t("cab.lostMonth", { count: agent.lostMonth })}
              </p>
            ) : null}
          </section>
        </div>
      ) : null}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <section
          className="bg-surface border-line rounded-[18px] border p-5"
          aria-label={t("cab.todoNow")}
        >
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-serif text-[17px] font-semibold">{t("cab.todoNow")}</h2>
            <Link2 href="/kalendarz" className="text-ink-soft text-[12.5px] underline">
              {t("cab.allTasks")}
            </Link2>
          </div>
          {d.todo.length === 0 ? (
            <p className="text-ink-soft text-[13.5px]">{t("cab.noTodo")}</p>
          ) : (
            <ul>
              {d.todo.map((x) => (
                <TodoRow
                  key={x.id}
                  id={x.id}
                  title={x.title}
                  leadId={x.lead_id}
                  leadName={x.lead_name}
                  dueLabel={dueText(x.due_at)}
                  tone={bucketOf(x.due_at, today)}
                  assignee={x.assignee}
                  assigneeAvatar={x.assignee_avatar}
                />
              ))}
            </ul>
          )}
        </section>
        <section
          className="bg-surface border-line rounded-[18px] border p-5"
          aria-label={t("cab.weekLeads")}
        >
          <h2 className="font-serif text-[17px] font-semibold">{t("cab.weekLeads")}</h2>
          <WeekBars values={d.perDay} todayIdx={todayIdx} />
        </section>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <section
          className="bg-surface border-line rounded-[18px] border p-5"
          aria-label={t("cab.newLeads")}
        >
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-serif text-[17px] font-semibold">{t("cab.newLeads")}</h2>
            <Link2 href="/leady" className="text-ink-soft text-[12.5px] underline">
              {t("cab.allLeads")}
            </Link2>
          </div>
          <ul>
            {newest.slice(0, 4).map((l) => (
              <li key={l.id} className="border-line border-b last:border-0">
                <Link2
                  href={`/leady/${l.id}`}
                  className="grid items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_11rem]"
                >
                  <span className="min-w-0">
                    <b className="block truncate text-[14px]">{l.client_name}</b>
                    <span className="text-ink-faint block truncate text-[12.5px]">
                      {[l.topic, l.event_city].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="bg-accent/10 text-accent w-fit rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold">
                    {options.stages.find((s) => s.key === l.stage_key)?.label_pl ?? l.stage_key}
                  </span>
                  <span className="text-ink-soft truncate text-[12.5px]">
                    {l.next ? `${l.next.title} · ${dueText(l.next.due_at)}` : ""}
                  </span>
                </Link2>
              </li>
            ))}
          </ul>
        </section>
        <section
          className="bg-surface border-line rounded-[18px] border p-5"
          aria-label={t("cab.nextMeetings")}
        >
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-serif text-[17px] font-semibold">{t("cab.nextMeetings")}</h2>
            <Link2 href="/kalendarz" className="text-ink-soft text-[12.5px] underline">
              {t("cab.calendarLink")}
            </Link2>
          </div>
          {d.meetings.length === 0 ? (
            <p className="text-ink-soft text-[13.5px]">{t("cab.noMeetings")}</p>
          ) : (
            <ul>
              {d.meetings.map((m) => (
                <li key={m.id} className="border-line border-b py-3 last:border-0">
                  <Link2 href={`/leady/${m.lead_id}`}>
                    <b className="block text-[14px]">{m.title}</b>
                    <span className="text-ink-faint text-[12.5px]">
                      {new Date(m.at).toLocaleString("pl-PL", {
                        weekday: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Europe/Warsaw",
                      })}{" "}
                      · {m.lead_name}
                    </span>
                  </Link2>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {agency ? (
        <section className="mt-10" aria-label={t("agency.pageTitle")}>
          <h2 className="mb-3 font-serif text-[22px] font-medium">{t("agency.pageTitle")}</h2>
          <AgencyBrain monthParam={month} />
        </section>
      ) : null}
    </>
  );
}
