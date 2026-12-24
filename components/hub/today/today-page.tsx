"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useMemo, useOptimistic, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Users } from "lucide-react";
import { StepCheck } from "@/components/hub/klienci/clients-view";
import { ClientTile, useStageChange, type ClientPatch, type ClientsCopy, type UiCopy } from "@/components/hub/klienci/shared";
import { BoxMark } from "@/components/hub/poczta/context";
import type { Lookups, TasksCopy } from "@/components/hub/tasks/shared";
import { TaskRow } from "@/components/hub/tasks/task-row";
import { CountUp, EASE_OUT, PageTitle, Segmented, useToast } from "@/components/hub/ui";
import { STEPS, type HubClient } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { updateThreadAction } from "@/lib/hub/poczta/actions";
import { listHref } from "@/lib/hub/poczta/href";
import { clock, daysBetween } from "@/lib/hub/poczta/time";
import type { MailBox, ThreadRow } from "@/lib/hub/poczta/types";
import type { HubProfile } from "@/lib/hub/profile";
import { nestTasks, taskQueryString, type HubTask, type TaskNode, type TaskStatus } from "@/lib/hub/tasks";
import { patchTask } from "@/lib/hub/tasks-actions";
import { STUCK_DAYS, TODAY_SCOPE_COOKIE, doneToday, dueTasks, stuckClients, type Scope, type WaitingMail } from "@/lib/hub/today";
import type pl from "@/messages/pl.json";

export type TodayCopy = (typeof pl)["hub"]["today"];
type Copy = {
  today: TodayCopy;
  tasks: TasksCopy;
  clients: ClientsCopy;
  mail: Pick<(typeof pl)["hub"]["mail"], "row" | "thread">;
  ui: UiCopy;
};

/** Сколько закрытая задача ещё стоит на месте: чтобы увидеть галочку, а не исчезновение строки. */
const SETTLE_MS = 700;

/**
 * «Dziś»: задачи со сроком, письма без ответа, застрявшие клиенты. У каждой строки слева галочка
 * «разобрались», а сама строка открывает дело. aside: профиль и команда, их рисует сервер.
 */
export function TodayPage({
  date,
  greeting,
  tasks: savedTasks,
  mail,
  clients: savedClients,
  team,
  me,
  boxes,
  mailOn,
  today,
  now,
  scope: initialScope,
  copy,
  aside,
}: {
  date: string;
  greeting: string;
  tasks: HubTask[];
  mail: Record<Scope, WaitingMail>;
  clients: HubClient[];
  team: HubProfile[];
  me: HubProfile;
  boxes: MailBox[];
  mailOn: boolean;
  today: string;
  now: string;
  scope: Scope;
  copy: Copy;
  aside: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [scope, setScope] = useState(initialScope);
  const [tasks, patchTasks] = useOptimistic(savedTasks, (all, p: { id: string; status: TaskStatus }) =>
    all.map((t) => (t.id === p.id ? { ...t, status: p.status, doneAt: p.status === "done" ? new Date().toISOString() : null } : t)),
  );
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const [handled, setHandled] = useOptimistic<ReadonlySet<string>, string>(new Set<string>(), (s, id) => new Set(s).add(id));
  const [clients, patchClient] = useOptimistic(savedClients, (all, { id, next }: ClientPatch) =>
    all.map((c) => (c.id === id ? { ...c, ...next } : c)),
  );
  const changeStage = useStageChange(copy.clients, copy.ui, patchClient);
  const c = copy.today;

  // ── Задачи ──
  const nodes = useMemo(() => nestTasks(tasks), [tasks]);
  const lookups: Lookups = { team, clients: [], me: me.userId, today, copy: copy.tasks, date: copy.ui.date };
  const settled = (t: TaskNode): TaskNode => (settling.has(t.id) ? { ...t, status: "todo" } : t);
  const groups = dueTasks(nodes.map(settled), scope, me.userId, today);
  const left = dueTasks(nodes, scope, me.userId, today).reduce((n, g) => n + g.tasks.length, 0);
  const done = doneToday(nodes, scope, me.userId, today);

  const setStatus = (task: HubTask, status: TaskStatus) =>
    startTransition(async () => {
      patchTasks({ id: task.id, status });
      const res = await patchTask(task.id, { status }).catch(() => ({ ok: false }));
      if (!res.ok) toast(copy.ui.failed);
    });
  const toggle = (task: TaskNode) => {
    // Нажали ещё раз, пока строка стоит на месте: передумали.
    if (settling.has(task.id)) return setStatus(task, "todo");
    setSettling((s) => new Set(s).add(task.id));
    setTimeout(
      () =>
        setSettling((s) => {
          const next = new Set(s);
          next.delete(task.id);
          return next;
        }),
      SETTLE_MS,
    );
    setStatus(task, "done");
    toast(fill(copy.tasks.toast.done, { title: task.title }), () => setStatus(task, task.status));
  };

  // ── Почта ──
  const letters = mail[scope].rows.filter((r) => !handled.has(r.id));
  const letterCount = mail[scope].total - (mail[scope].rows.length - letters.length);
  const close = (row: ThreadRow, closed: boolean) =>
    startTransition(async () => {
      if (closed) setHandled(row.id);
      const res = await updateThreadAction(row.id, { closed }).catch(() => ({ ok: false }));
      if (!res.ok) toast(copy.ui.failed);
    });

  const stuck = stuckClients(clients, new Date(now));

  const mailHref = (threadId?: string) =>
    listHref({ folder: "odpowiedz", filter: "wszystkie", q: "", limit: 60, threadId }, {});
  const tasksHref = (open: string | null) =>
    `/zadania${taskQueryString({ view: scope === "mine" ? "mine" : "all", client: null, assignee: null, layout: "list", open })}`;

  const jumps = [
    { id: "zadania", label: c.tasks.short, n: left },
    { id: "maile", label: c.mail.short, n: letterCount },
    { id: "klienci", label: c.clients.short, n: stuck.length },
  ];

  return (
    <div className="dz">
      <header className="dz-head">
        <div className="min-w-0">
          <p className="text-ink-faint first-letter:uppercase">{date}</p>
          <PageTitle text={greeting} />
        </div>
        <Segmented<Scope>
          label={c.scope.label}
          value={scope}
          onChange={(next) => {
            setScope(next);
            document.cookie = `${TODAY_SCOPE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          }}
          items={[
            { id: "mine", label: c.scope.mine },
            { id: "team", label: c.scope.team },
          ]}
        />
      </header>

      {/* Телефон: сколько чего ждёт видно сразу, ещё до прокрутки. */}
      <nav aria-label={c.jump} className="dz-jump">
        {jumps.map((j) => (
          <a key={j.id} href={`#${j.id}`} className="hub-card">
            <span className="hub-h text-[20px] leading-none">
              <CountUp value={j.n} />
            </span>
            <span className="text-[13px] text-ink-soft">{j.label}</span>
          </a>
        ))}
      </nav>

      <div className="dz-body">
        <div className="dz-col">
          <Block id="zadania" title={c.tasks.title} count={left} href={tasksHref(null)} link={c.tasks.all} order={0} note={done > 0 && left > 0 ? fill(c.tasks.progress, { done, all: done + left }) : undefined}>
            {done > 0 && left > 0 && (
              <div className="dz-progress" aria-hidden>
                <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: done / (done + left) }} transition={{ duration: 0.6, ease: EASE_OUT }} />
              </div>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              {groups.length === 0 && (
                <Clear
                  key="clear"
                  title={done > 0 ? c.tasks.done : scope === "mine" ? c.tasks.empty : c.tasks.emptyTeam}
                  text={done > 0 ? fill(c.tasks.doneText, { n: done }) : undefined}
                />
              )}
            </AnimatePresence>
            {groups.map((g) => (
              <section key={g.bucket} aria-labelledby={`dz-${g.bucket}`}>
                <h3 id={`dz-${g.bucket}`} className="zd-group" data-bucket={g.bucket}>
                  {copy.tasks.groups[g.bucket]}
                  <span className="font-normal text-ink-faint tabular-nums">{g.tasks.length}</span>
                </h3>
                <Rows>
                  {g.tasks.map((t) => (
                    <Row key={t.id}>
                      <TaskRow
                        task={settling.has(t.id) ? { ...t, status: nodes.find((n) => n.id === t.id)?.status ?? "done" } : t}
                        selected={false}
                        lookups={lookups}
                        onOpen={() => router.push(tasksHref(t.id))}
                        onToggle={() => toggle(t)}
                      />
                    </Row>
                  ))}
                </Rows>
              </section>
            ))}
          </Block>

          <Block id="maile" title={c.mail.title} count={letterCount} href={mailHref()} link={c.mail.all} order={1}>
            {letters.length === 0 &&
              (mailOn ? (
                <Clear title={c.mail.empty} />
              ) : (
                <p className="dz-note">
                  {c.mail.off}
                  <Link href="/poczta/skrzynki" className="hub-btn">
                    {c.mail.connect}
                  </Link>
                </p>
              ))}
            <Rows>
              {letters.map((r) => (
                <Row key={r.id}>
                  <Letter
                    row={r}
                    box={boxes.find((b) => b.id === r.boxId)}
                    href={mailHref(r.id)}
                    now={now}
                    team={team}
                    me={me}
                    copy={copy}
                    onDone={() => {
                      close(r, true);
                      toast(copy.mail.thread.closed, () => close(r, false));
                    }}
                  />
                </Row>
              ))}
            </Rows>
            {letterCount > letters.length && (
              <Link href={mailHref()} className="dz-more">
                {fill(c.mail.more, { n: letterCount })}
              </Link>
            )}
          </Block>
        </div>

        <div className="dz-col dz-side">
          <Block id="klienci" title={c.clients.title} count={stuck.length} href="/klienci" link={c.clients.all} order={2}>
            {stuck.length === 0 ? (
              <Clear title={clients.length ? c.clients.empty : c.clients.none} plain={!clients.length} />
            ) : (
              <p className="px-4 pb-2 text-[13px] text-ink-faint">{fill(c.clients.hint, { n: STUCK_DAYS })}</p>
            )}
            <Rows>
              {stuck.map(({ client, days }) => {
                const next = copy.clients.next[STEPS[client.stage]];
                return (
                  <Row key={client.id}>
                    <div className="zd-row">
                      <StepCheck
                        key={client.stage}
                        label={fill(copy.clients.done, { step: `${next}, ${client.name}` })}
                        onDone={() => changeStage(client, client.stage + 1)}
                      />
                      <Link href={`/klienci/${client.id}`} className="zd-open">
                        <span className="zd-title">
                          <span className="zd-name">{next}</span>
                        </span>
                        <span className="zd-meta">
                          <span className="zd-client">{client.name}</span>
                        </span>
                        <span className="zd-due">
                          <span className="hub-chip" data-tone={days >= STUCK_DAYS * 2 ? "urgent" : "hold"}>
                            {fill(c.clients.days, { n: days })}
                          </span>
                        </span>
                        <ClientTile client={client} size={22} />
                      </Link>
                    </div>
                  </Row>
                );
              })}
            </Rows>
          </Block>
          {aside}
        </div>
      </div>
    </div>
  );
}

function Block({
  id,
  title,
  count,
  href,
  link,
  order,
  note,
  children,
}: {
  id: string;
  title: string;
  count: number;
  href: string;
  link: string;
  order: number;
  note?: string;
  children: ReactNode;
}) {
  return (
    <motion.section
      id={id}
      aria-labelledby={`${id}-title`}
      className="hub-card dz-block"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT, delay: order * 0.06 }}
    >
      <header className="dz-blockhead">
        <h2 id={`${id}-title`} className="hub-h truncate text-[16px]">
          {title}
        </h2>
        {count > 0 && (
          <span className="text-ink-faint">
            <CountUp value={count} />
          </span>
        )}
        <span className="ml-auto truncate text-[13px] text-ink-faint tabular-nums">{note}</span>
        <Link href={href} aria-label={link} title={link} className="hub-btn hub-btn-ghost hub-btn-icon flex-none">
          <ArrowRight size={17} strokeWidth={1.75} />
        </Link>
      </header>
      {children}
    </motion.section>
  );
}

const Rows = ({ children }: { children: ReactNode }) => (
  <ul>
    <AnimatePresence initial={false}>{children}</AnimatePresence>
  </ul>
);

/** Строка складывается, когда с ней разобрались, и раскрывается, если вернулась. */
function Row({ children }: { children: ReactNode }) {
  return (
    <motion.li
      className="overflow-hidden"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
    >
      {children}
    </motion.li>
  );
}

/** Раздел разобран: галочка рисуется линией. */
function Clear({ title, text, plain = false }: { title: string; text?: string; plain?: boolean }) {
  return (
    <motion.div className="dz-clear" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <span aria-hidden data-plain={plain || undefined}>
        {plain ? (
          <Users size={16} strokeWidth={1.75} />
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M20 6 9 17l-5-5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.15 }} />
          </svg>
        )}
      </span>
      <p>
        <b className="font-semibold">{title}</b>
        {text && <span className="block text-[13px] text-ink-faint">{text}</span>}
      </p>
    </motion.div>
  );
}

function Letter({
  row,
  box,
  href,
  now,
  team,
  me,
  copy,
  onDone,
}: {
  row: ThreadRow;
  box: MailBox | undefined;
  href: string;
  now: string;
  team: HubProfile[];
  me: HubProfile;
  copy: Copy;
  onDone: () => void;
}) {
  const days = daysBetween(new Date(row.at), new Date(now));
  const subject = row.subject || copy.mail.row.noSubject;
  return (
    <div className="zd-row">
      <StepCheck label={fill(copy.today.mail.handled, { subject })} onDone={onDone} />
      <Link href={href} className="zd-open">
        <span className="zd-title">
          <span className="zd-name">{subject}</span>
        </span>
        <span className="zd-meta">
          {/* Без клиента отправитель встаёт в столбец клиентов, чтобы строки не съезжали. */}
          <span className={row.clientName ? "dz-from" : "zd-client"}>{row.fromName || row.fromEmail}</span>
          {row.clientName && <span className="zd-client">{row.clientName}</span>}
        </span>
        <span className="zd-due">
          <span className="hub-chip tabular-nums" data-tone={days > 0 ? "hold" : undefined}>
            {days > 0 ? fill(copy.mail.row.waitingDays, { n: days }) : clock(new Date(row.at))}
          </span>
        </span>
        <span title={box?.address}>
          <BoxMark box={box} team={team} me={me} />
          <span className="sr-only">{box?.address}</span>
        </span>
      </Link>
    </div>
  );
}
