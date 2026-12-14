"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Mail,
  Pencil,
  Phone,
  PhoneOff,
  Plus,
  Settings,
  StickyNote,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { editLead, undoLead } from "@/lib/leads/actions";
import type { PipelineStage } from "@/lib/leads/types";
import { blockingTasks, nestTasks, warsawDay, type TaskRow } from "@/lib/tasks/logic";
import type { TaskComment } from "@/lib/tasks/queries";
import { openLeadAction } from "@/components/tasks/fab";
import { DeleteCabinetButton } from "@/components/cabinet/delete-cabinet";
import { LeadSettingsDialog, type LeadSettings } from "@/components/cabinet/lead-settings";
import {
  convertLeadAction,
  deleteLeadAction,
  openClientCrmAction,
  setClientLostAction,
} from "@/lib/agency/actions";
import { TaskItem, type Person } from "@/components/tasks/task-item";

export type CardLead = {
  id: string;
  version: string;
  name: string;
  stageKey: string;
  phone: string | null;
  email: string | null;
  source: string;
  city: string | null;
  topic: string | null;
  budgetGrosze: number | null;
  message: string;
  createdAt: string;
  contactName: string | null;
};
export type CardEvent = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
};
export type CardOrder = { id: string; title: string; amount_grosze: number; status: string };

const plShort = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Warsaw",
  });
};
const plTime = (iso: string) =>
  new Date(iso).toLocaleString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Warsaw",
  });
const money = (g: number) =>
  new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
    maximumFractionDigits: 0,
  }).format(g / 100);

const panel = "bg-surface border-line rounded-[18px] border p-[22px]";
const eyebrow = "text-ink-faint text-[11px] font-bold tracking-[0.08em] uppercase";

/**
 * Karta klienta (kabinet OWO Ads / Adama), 1:1 z prototypu: oś etapów po lewej,
 * bieżący etap z zadaniami, kolumna boczna z danymi klienta, zespołem i historią.
 */
export function LeadCard({
  lead,
  stages,
  entered,
  templateCounts,
  tasks,
  comments,
  team,
  today,
  orders,
  events,
  agency,
  client,
  settings,
  canDelete,
  canDeleteCabinet,
  intake,
  closer,
}: {
  lead: CardLead;
  stages: PipelineStage[];
  entered: Record<string, string>;
  templateCounts: Record<string, number>;
  tasks: TaskRow[];
  comments: TaskComment[];
  team: Person[];
  today: string;
  orders: CardOrder[] | null;
  events: CardEvent[];
  agency: boolean;
  client: {
    id: string;
    orgId: string | null;
    since: string | null;
    status: string;
    orgName: string | null;
  } | null;
  settings: LeadSettings | null;
  canDelete: boolean;
  canDeleteCabinet: boolean;
  intake?: React.ReactNode;
  closer?: React.ReactNode;
}) {
  const router = useRouter();
  const [log, setLog] = useState<"call" | "note" | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(lead.version);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState("");
  const flash = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 4000);
  };

  const spine = useMemo(
    () =>
      [...stages]
        .sort((a, b) => a.position - b.position)
        .filter((s) => s.kind !== "lost" || s.key === lead.stageKey),
    [stages, lead.stageKey],
  );
  const idx = spine.findIndex((s) => s.key === lead.stageKey);
  const next = spine.slice(idx + 1).find((s) => s.kind !== "lost");
  const tree = nestTasks(tasks);
  const stageTasks = tree.filter((x) => x.stage_key === lead.stageKey);
  const others = tree.filter((x) => x.stage_key !== lead.stageKey && !x.done_at);
  const blockers = blockingTasks(tasks, lead.stageKey);
  const doneHere = stageTasks.filter((x) => x.done_at).length;
  const nextTask = tasks
    .filter((x) => !x.done_at)
    .sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
  const nextOverdue = nextTask ? warsawDay(nextTask.due_at) < today : false;

  function go(key: string) {
    start(async () => {
      const r = await editLead(lead.id, version, "stage_key", key);
      if (r.error) setError(r.error);
      else {
        setError("");
        if (r.updatedAt) setVersion(r.updatedAt);
        setUndo(r.eventId ?? null);
        router.refresh();
        setTimeout(() => setUndo(null), 8000);
      }
    });
  }

  const subtitle = [lead.topic, lead.city, lead.contactName ? `kontakt: ${lead.contactName}` : null]
    .filter(Boolean)
    .join(" · ");
  const work = team
    .map((p) => ({
      p,
      open: tasks.filter((x) => x.assigned_to === p.id && !x.done_at).length,
      total: tasks.filter((x) => x.assigned_to === p.id).length,
    }))
    .filter((x) => x.total > 0);

  return (
    <div className="grid items-start gap-11 xl:grid-cols-[minmax(0,1fr)_21rem]" data-lead-card>
      <div className="min-w-0">
        <nav aria-label="breadcrumb" className="text-ink-faint text-[13px]">
          {t(agency ? "cab.agency" : "cab.agent")} ›{" "}
          <Link href="/leady" className="hover:underline">
            {t("cab.crumbLeads")}
          </Link>{" "}
          › {lead.name} · {t("cab.since", { date: plShort(lead.createdAt) })}
          {lead.source ? ` · ${lead.source}` : ""}
        </nav>
        <h1 className="mt-2 font-serif text-[34px] leading-[1.1] font-medium tracking-[-0.02em] sm:text-[40px]">
          {lead.name}
          {agency ? (
            <span
              className={cn(
                "ml-3 inline-block -translate-y-1.5 rounded-full px-3 py-1 font-sans text-[12px] font-semibold tracking-normal",
                client ? "bg-ok/15 text-ok" : "bg-surface-2 text-ink-soft",
              )}
            >
              {client
                ? t("cab.statusClientSince", { date: client.since ? plShort(client.since) : "" })
                : t("cab.leadBadge")}
            </span>
          ) : null}
        </h1>
        {subtitle ? <p className="text-ink-soft mt-1.5 text-[14px]">{subtitle}</p> : null}
        <p
          className={cn(
            "mt-3.5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold",
            nextTask && nextOverdue
              ? "border-urgent/30 bg-urgent/10 text-urgent"
              : "border-accent/25 bg-accent/10 text-accent",
          )}
        >
          <Clock className="size-3.5" aria-hidden />
          {nextTask
            ? `${t("cab.nextTask")}: ${nextTask.title}${nextTask.assigned_to ? ` · ${team.find((p) => p.id === nextTask.assigned_to)?.name.split(" ")[0] ?? ""}` : ""}`
            : t("cab.noNextTask")}
        </p>

        <ol
          className="before:bg-line-strong relative mt-7 pl-11 before:absolute before:top-2.5 before:bottom-5 before:left-[13px] before:w-0.5"
          aria-label={t("tasks.journey")}
        >
          {spine.map((s, i) => {
            const state = i < idx ? "done" : i === idx ? "cur" : "todo";
            const mine = tasks.filter((x) => x.stage_key === s.key && !x.parent_id);
            const done = mine.filter((x) => x.done_at).length;
            const num = (
              <span
                className={cn(
                  "absolute top-0.5 -left-11 grid size-7 place-items-center rounded-full text-[12px] font-semibold",
                  state === "cur" &&
                    "bg-accent text-accent-ink shadow-[0_0_0_7px_color-mix(in_srgb,var(--accent)_16%,transparent)]",
                  state === "done" && "border-line-strong bg-surface text-ink-faint border-2",
                  state === "todo" && "border-line-strong bg-surface text-ink-faint border-2",
                )}
              >
                {state === "done" ? (
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                ) : (
                  i + 1
                )}
              </span>
            );
            if (state === "cur")
              return (
                <li key={s.key} aria-current="step" className="relative pb-4">
                  {num}
                  <h2 className="font-serif text-[22px] leading-tight font-semibold">
                    {s.label_pl}
                  </h2>
                  <p className="text-ink-soft text-[13px]">{t("cab.stageCurrent")}</p>
                  <div className="bg-surface border-line mt-2.5 rounded-[18px] border p-[22px] shadow-[0_18px_30px_-24px_color-mix(in_srgb,var(--ink)_50%,transparent)]">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-accent text-[11px] font-bold tracking-[0.08em] uppercase">
                        {t("cab.tasksOnStage")} · {doneHere}/{stageTasks.length}
                      </p>
                      <p className="text-ink-soft text-[12.5px]">
                        {blockers.length > 0
                          ? t("cab.untilNext", { count: blockers.length })
                          : t("cab.readyNext")}
                      </p>
                    </div>
                    <div className="bg-surface-2 mt-2 h-1.5 overflow-hidden rounded">
                      <i
                        className="bg-ink block h-full"
                        style={{
                          width: `${stageTasks.length ? (doneHere / stageTasks.length) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    {stageTasks.length === 0 ? (
                      <p className="text-ink-soft mt-3 text-[13.5px]">{t("tasks.stageEmpty")}</p>
                    ) : null}
                    <ul className="mt-1">
                      {stageTasks.map((x) => (
                        <TaskItem
                          key={x.id}
                          task={x}
                          team={team}
                          today={today}
                          comments={comments}
                          onError={setError}
                        />
                      ))}
                    </ul>
                    {others.length > 0 ? (
                      <>
                        <p className={cn(eyebrow, "mt-4")}>{t("tasks.otherOpen")}</p>
                        <ul>
                          {others.map((x) => (
                            <TaskItem
                              key={x.id}
                              task={x}
                              team={team}
                              today={today}
                              comments={comments}
                              onError={setError}
                            />
                          ))}
                        </ul>
                      </>
                    ) : null}
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => openLeadAction("task")}>
                        <Check className="size-4" aria-hidden />
                        {t("cab.addTask")}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => openLeadAction("call")}>
                        <Phone className="size-4" aria-hidden />
                        {t("cab.logCall")}
                      </Button>
                      {lead.email ? (
                        <Link
                          href={`/poczta?c=${encodeURIComponent(lead.email.toLowerCase())}`}
                          className="border-line bg-surface hover:bg-surface-2 inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium"
                        >
                          <Mail className="size-4" aria-hidden />
                          {t("cab.writeMessage")}
                        </Link>
                      ) : null}
                    </div>
                    {next ? (
                      <div className="border-line mt-4 flex flex-wrap items-center gap-3 border-t border-dashed pt-4">
                        <Button
                          disabled={pending || blockers.length > 0}
                          onClick={() => go(next.key)}
                        >
                          {t("tasks.goNext", { stage: next.label_pl })}
                          <ArrowRight className="size-4" aria-hidden />
                        </Button>
                        {blockers.length > 0 ? (
                          <button
                            type="button"
                            className="text-ink-soft hover:text-ink text-[13px] underline"
                            onClick={() => go(next.key)}
                          >
                            {t("cab.forceLower")}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {error ? (
                      <p role="alert" className="text-urgent mt-3 text-[13px]">
                        {error}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            return (
              <li key={s.key} className={cn("relative pb-4", state === "todo" && "opacity-85")}>
                {num}
                <button
                  type="button"
                  className="block text-left"
                  disabled={state === "todo"}
                  aria-expanded={state === "done" ? opened === s.key : undefined}
                  onClick={() => setOpened(opened === s.key ? null : s.key)}
                >
                  <h2
                    className={cn(
                      "font-serif text-[18px] leading-tight font-semibold",
                      state === "done" && "hover:underline",
                    )}
                  >
                    {s.label_pl}
                  </h2>
                  <p className="text-ink-faint text-[13px]">
                    {state === "done"
                      ? [
                          entered[s.key] ? plTime(entered[s.key]) : null,
                          mine.length ? t("cab.tasksDone", { done, total: mine.length }) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : (templateCounts[s.key] ?? 0) > 0
                        ? t("cab.templateTasks", { count: templateCounts[s.key] })
                        : t("cab.noTemplate")}
                  </p>
                </button>
                {state === "done" && opened === s.key && mine.length > 0 ? (
                  <ul className="border-line text-ink-soft mt-2 grid gap-1.5 border-l-2 pl-3 text-[13px]">
                    {mine.map((x) => (
                      <li key={x.id} className={cn(x.done_at && "line-through")}>
                        {x.title}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <aside className="grid gap-4 xl:sticky xl:top-5">
        <section className={panel} aria-label={t("cab.client")}>
          <p className={eyebrow}>{t("cab.client")}</p>
          <p className="mt-1 font-serif text-[22px] leading-tight font-medium">
            {lead.contactName ?? lead.name}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {lead.phone ? (
              <a
                href={`tel:${lead.phone}`}
                className="bg-ink text-bg inline-flex h-10 items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold"
              >
                <Phone className="size-4" aria-hidden />
                {t("cab.call")}
              </a>
            ) : (
              <span />
            )}
            {lead.email ? (
              <Link
                href={`/poczta?c=${encodeURIComponent(lead.email.toLowerCase())}`}
                className="border-line-strong bg-surface inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border text-[13px] font-semibold"
              >
                <Mail className="size-4" aria-hidden />
                {t("cab.email")}
              </Link>
            ) : null}
          </div>
          <dl className="mt-3 text-[13.5px]">
            {(
              [
                ["cab.phone", lead.phone],
                ["cab.email", lead.email],
                ["cab.source", lead.source],
                ["cab.city", lead.city],
                ["cab.topic", lead.topic],
                ["cab.budget", lead.budgetGrosze != null ? money(lead.budgetGrosze) : null],
              ] as [MessageKey, string | null][]
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div
                  key={k}
                  className="border-line flex justify-between gap-3 border-b py-2 last:border-0"
                >
                  <dt className="text-ink-faint">{t(k)}</dt>
                  <dd className="text-right font-semibold break-all">{v}</dd>
                </div>
              ))}
          </dl>
          {lead.message ? (
            <p className="text-ink-soft mt-2 text-[13px] break-words whitespace-pre-wrap">
              {lead.message}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-ink-soft hover:text-ink mt-3 inline-flex items-center gap-1.5 text-[12.5px] underline"
          >
            <Pencil className="size-3.5" aria-hidden />
            {t("cab.edit")}
          </button>
          {canDelete ? (
            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="text-ink-faint hover:text-urgent mt-3 ml-4 inline-flex items-center gap-1.5 text-[12.5px] underline"
            >
              <Trash2 className="size-3.5" aria-hidden />
              {t("cab.delete")}
            </button>
          ) : null}
        </section>
        {intake}
        {closer}

        {agency ? (
          <section className={panel} aria-label={t("cab.statusPanel")}>
            {client ? (
              <div className="grid gap-2">
                <Link
                  href={`/agencja/klienci/${client.id}`}
                  className="border-line-strong bg-surface inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border text-[13px] font-semibold"
                >
                  <Settings className="size-4" aria-hidden />
                  {t("cab.clientSettings")}
                </Link>
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await setClientLostAction(lead.id, client.status !== "lost");
                      if (r.error) setError(r.error);
                      else {
                        setError("");
                        router.refresh();
                      }
                    })
                  }
                >
                  {t(client.status === "lost" ? "cab.restoreClient" : "cab.markLost")}
                </Button>
                {client.orgId ? (
                  <form action={openClientCrmAction.bind(null, client.orgId)}>
                    <button
                      type="submit"
                      className="bg-ink text-bg inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold"
                    >
                      <Briefcase className="size-4" aria-hidden />
                      {t("cab.enterCabinet")}
                    </button>
                  </form>
                ) : (
                  <p className="text-ink-faint text-[12.5px]">{t("cab.noCabinet")}</p>
                )}
                {canDeleteCabinet && client.orgId && client.orgName ? (
                  <DeleteCabinetButton
                    orgId={client.orgId}
                    orgName={client.orgName}
                    label={t("cab.deleteClientCabinet")}
                  />
                ) : null}
              </div>
            ) : (
              <div className="grid gap-2">
                <p className="text-ink-soft text-[13px]">
                  {t("cab.statusLeadHint", {
                    stage: stages.find((s) => s.kind === "won")?.label_pl ?? "Klient",
                  })}
                </p>
                <Button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const c = await convertLeadAction(lead.id);
                      if (c.ok) {
                        flash(t("cab.becameClient"));
                        router.refresh();
                      } else if (c.error) setError(c.error);
                    })
                  }
                >
                  <Briefcase className="size-4" aria-hidden />
                  {t("cab.toClient")}
                </Button>
                {settings ? (
                  <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
                    <Settings className="size-4" aria-hidden />
                    {t("cab.leadSettings")}
                  </Button>
                ) : null}
              </div>
            )}
          </section>
        ) : null}

        {orders ? (
          <section className={panel} aria-label={t("cab.services")}>
            <p className={eyebrow}>{t("cab.services")}</p>
            {orders.length === 0 ? (
              <p className="text-ink-soft mt-2 text-[13.5px]">{t("cab.noOrders")}</p>
            ) : (
              <ul className="mt-1">
                {orders.map((o) => (
                  <li
                    key={o.id}
                    className="border-line flex justify-between gap-3 border-b py-2 text-[13.5px] last:border-0"
                  >
                    <Link href={`/agencja/zlecenia/${o.id}`} className="hover:underline">
                      {o.title}
                    </Link>
                    <b>{money(o.amount_grosze)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {work.length > 0 ? (
          <section className={panel} aria-label={t("cab.teamAtClient")}>
            <p className={eyebrow}>{t("cab.teamAtClient")}</p>
            <ul className="mt-2 grid gap-2.5">
              {work.map(({ p, open, total }) => (
                <li key={p.id} className="flex items-center gap-2.5 text-[13.5px]">
                  <Avatar name={p.name} src={p.avatar} size={22} />
                  {p.name.split(" ")[0]}
                  <span className="ml-auto">
                    <b>{t("cab.openOf", { open, total })}</b>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className={panel} aria-label={t("cab.history")}>
          <p className={eyebrow}>
            {t("cab.history")} · {events.length}
          </p>
          <div className="mt-2 flex gap-2">
            {(["call", "note"] as const).map((k) => (
              <Button key={k} size="sm" variant="secondary" onClick={() => setLog(k)}>
                {t(k === "call" ? "cab.calls" : "cab.notes")} ·{" "}
                {events.filter((e) => e.type === k).length}
              </Button>
            ))}
          </div>
          <ol className="mt-2 max-h-[30rem] overflow-auto">
            {events.map((e) => {
              const st = eventStyle(e);
              const Icon = st.icon;
              return (
                <li
                  key={e.id}
                  className="border-line flex gap-3 border-b py-2.5 text-[13px] last:border-0"
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full",
                      st.tone,
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <b className="font-semibold">{eventTitle(e, stages)}</b>
                    {typeof e.payload.text === "string" && e.payload.text ? (
                      <span className="text-ink-soft block break-words">{e.payload.text}</span>
                    ) : null}
                    {typeof e.payload.title === "string" ? (
                      <span className="text-ink-soft block">{e.payload.title}</span>
                    ) : null}
                    <small className="text-ink-faint block text-[11.5px]">
                      {plTime(e.created_at)}
                    </small>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </aside>

      {log ? (
        <EventLogDialog
          kind={log}
          events={events.filter((e) => e.type === log)}
          onClose={() => setLog(null)}
        />
      ) : null}

      {editing ? (
        <EditDialog
          lead={lead}
          version={version}
          onClose={() => setEditing(false)}
          onSaved={(v) => {
            setVersion(v);
            setEditing(false);
            router.refresh();
          }}
        />
      ) : null}

      {settingsOpen && settings ? (
        <LeadSettingsDialog
          leadId={lead.id}
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onSaved={() => {
            setSettingsOpen(false);
            router.refresh();
          }}
        />
      ) : null}
      {deleting ? (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-black/40"
          onClick={() => setDeleting(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("cab.deleteTitle", { name: lead.name })}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface grid w-full max-w-sm gap-3 rounded-2xl p-5 shadow-[var(--shadow-pop)]"
          >
            <h2 className="font-serif text-[20px] font-semibold">
              {t("cab.deleteTitle", { name: lead.name })}
            </h2>
            <p className="text-ink-soft text-[13.5px]">{t("cab.deleteText")}</p>
            {error ? (
              <p role="alert" className="text-urgent text-[13px]">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button
                disabled={pending}
                className="bg-urgent text-white"
                onClick={() =>
                  start(async () => {
                    const r = await deleteLeadAction(lead.id);
                    if (r?.error) setError(r.error);
                  })
                }
              >
                {t("cab.deleteConfirm")}
              </Button>
              <Button variant="secondary" onClick={() => setDeleting(false)}>
                {t("cab.cancel")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {toast ? (
        <div
          role="status"
          className="bg-ink text-bg fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-[13.5px] shadow-[var(--shadow-pop)]"
        >
          {toast}
        </div>
      ) : null}
      {undo ? (
        <div
          role="status"
          className="bg-ink text-bg fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5 text-[13.5px] shadow-[var(--shadow-pop)]"
        >
          {t("tasks.stageChanged")}
          <button
            type="button"
            className="text-accent font-semibold"
            onClick={() =>
              start(async () => {
                const r = await undoLead(lead.id, undo);
                setUndo(null);
                if (r.error) setError(r.error);
                else router.refresh();
              })
            }
          >
            {t("tasks.undo")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function eventStyle(e: CardEvent): { icon: LucideIcon; tone: string } {
  switch (e.type) {
    case "call":
      return e.payload.result === "no_answer"
        ? { icon: PhoneOff, tone: "bg-urgent/10 text-urgent" }
        : { icon: Phone, tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" };
    case "meeting":
      return { icon: CalendarDays, tone: "bg-blue-500/15 text-blue-700 dark:text-blue-400" };
    case "note":
      return { icon: StickyNote, tone: "bg-amber-500/20 text-amber-700 dark:text-amber-400" };
    case "message":
    case "email_sent":
      return { icon: Mail, tone: "bg-violet-500/15 text-violet-700 dark:text-violet-400" };
    case "task_done":
      return {
        icon: CheckCircle2,
        tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
      };
    case "reminder":
      return { icon: Bell, tone: "bg-urgent/10 text-urgent" };
    case "created":
      return { icon: Plus, tone: "bg-surface-2 text-ink-soft" };
    default:
      return { icon: Check, tone: "bg-accent/12 text-accent" };
  }
}

function eventTitle(e: CardEvent, stages: PipelineStage[]): string {
  switch (e.type) {
    case "stage_changed": {
      const patch = e.payload.patch as { stage_key?: string } | undefined;
      const label = stages.find((s) => s.key === patch?.stage_key)?.label_pl ?? "";
      return t("cab.hist.stage", { stage: label });
    }
    case "call":
      return e.payload.result === "no_answer"
        ? t("cab.hist.callNoAnswer")
        : t("cab.hist.callReached");
    case "task_done":
      return t("cab.hist.task_done");
    case "reminder":
      return t("cab.hist.reminder");
    case "meeting":
      return t("cab.hist.meeting");
    case "message":
      return t("cab.hist.message");
    case "note":
      return t("cab.hist.note");
    case "created":
      return t("cab.hist.created");
    case "edited":
      return t("cab.hist.edited");
    case "restored":
      return t("cab.hist.restored");
    default:
      return t("cab.hist.other");
  }
}

const FIELDS: {
  field:
    "client_name" | "phone_e164" | "email" | "event_city" | "topic" | "budget_grosze" | "message";
  label: MessageKey;
}[] = [
  { field: "client_name", label: "leads.fields.client_name" },
  { field: "phone_e164", label: "cab.phone" },
  { field: "email", label: "cab.email" },
  { field: "event_city", label: "cab.city" },
  { field: "topic", label: "cab.topic" },
  { field: "budget_grosze", label: "cab.budget" },
  { field: "message", label: "cab.message" },
];

function EventLogDialog({
  kind,
  events,
  onClose,
}: {
  kind: "call" | "note";
  events: CardEvent[];
  onClose: () => void;
}) {
  const title = t(kind === "call" ? "cab.calls" : "cab.notes");
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface grid max-h-[90dvh] w-full max-w-lg gap-3 overflow-auto rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
      >
        <h2 className="font-serif text-[20px] font-semibold">{title}</h2>
        {events.length === 0 ? (
          <p className="text-ink-soft text-[13px]">{t("cab.logEmpty")}</p>
        ) : null}
        <ul>
          {events.map((e) => (
            <li key={e.id} className="border-line border-b py-2.5 last:border-0">
              <p className="text-ink-faint text-[12px]">
                {plTime(e.created_at)}
                {kind === "call"
                  ? ` · ${t(e.payload.result === "no_answer" ? "cab.callNoAnswer" : "cab.callReached")}`
                  : ""}
              </p>
              <p className="mt-1 text-[13.5px] break-words whitespace-pre-wrap">
                {typeof e.payload.text === "string" && e.payload.text ? e.payload.text : "—"}
              </p>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("cab.close")}
        </Button>
      </div>
    </div>
  );
}

function EditDialog({
  lead,
  version,
  onClose,
  onSaved,
}: {
  lead: CardLead;
  version: string;
  onClose: () => void;
  onSaved: (version: string) => void;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const initial: Record<string, string> = {
    client_name: lead.name,
    phone_e164: lead.phone ?? "",
    email: lead.email ?? "",
    event_city: lead.city ?? "",
    topic: lead.topic ?? "",
    budget_grosze: lead.budgetGrosze != null ? String(lead.budgetGrosze / 100) : "",
    message: lead.message,
  };
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={t("cab.editTitle")}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface grid max-h-[90dvh] w-full max-w-md gap-3 overflow-auto rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            let v = version;
            for (const { field } of FIELDS) {
              const value = String(f.get(field) ?? "");
              if (value === initial[field]) continue;
              const r = await editLead(lead.id, v, field, value);
              if (r.error) return setError(r.error);
              if (r.updatedAt) v = r.updatedAt;
            }
            onSaved(v);
          });
        }}
      >
        <h2 className="font-serif text-[20px] font-semibold">{t("cab.editTitle")}</h2>
        {FIELDS.map(({ field, label }) => (
          <label key={field} className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
            {t(label)}
            {field === "message" ? (
              <textarea
                name={field}
                defaultValue={initial[field]}
                className="border-line-strong bg-surface min-h-20 rounded-[11px] border p-3 text-[13.5px] font-normal"
              />
            ) : (
              <input
                name={field}
                defaultValue={initial[field]}
                className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[13.5px] font-normal"
              />
            )}
          </label>
        ))}
        {error ? (
          <p role="alert" className="text-urgent text-[13px]">
            {t("cab.saveError")}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {t("cab.save")}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("cab.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
