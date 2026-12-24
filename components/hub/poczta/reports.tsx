"use client";

import Link from "next/link";
import { ArrowLeft, ChevronDown, FilePlus2, MailOpen, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { buildHref, listHref, type ListState } from "@/lib/hub/poczta/href";
import { monthLabel, periodLabel, type Missing, type Report, type ReportClient } from "@/lib/hub/poczta/reports";
import { shortTime } from "@/lib/hub/poczta/time";
import type { Thread } from "@/lib/hub/poczta/types";
import { hueOf } from "../avatar";
import { EASE_OUT, Empty } from "../ui";
import { Tracking } from "./client-panel";
import { fill, useMail } from "./context";
import { FileChip } from "./editor";
import { SearchBox } from "./list";

const TONE = { sent: undefined, delivered: undefined, opened: "ok", bounced: "urgent" } as const;
const DOT = { sent: "bg-[var(--ink-faint)]", delivered: "bg-[var(--ink-faint)]", opened: "bg-ok", bounced: "bg-urgent" } as const;

function Mark({ person, size }: { person: ReportClient; size: number }) {
  return (
    <span aria-hidden className="hub-av flex-none" style={{ "--h": hueOf(person.name), width: size, height: size, fontSize: size * 0.4 } as React.CSSProperties}>
      {person.name.split(/[\s@.]+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
    </span>
  );
}

/** Слева: клиенты, которым идут рапорты. Одна строка на клиента, как чат. */
export function ReportPeople({ people, state, current }: { people: ReportClient[]; state: ListState; current?: string }) {
  const { copy, now } = useMail();
  const c = copy.reports;
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className="grid flex-none gap-2.5 border-b border-line p-3">
        <SearchBox state={state} />
        <Link href={buildHref()} prefetch={false} className="hub-btn"><FilePlus2 size={16} strokeWidth={1.75} /> {c.prepare}</Link>
      </div>
      {people.length ? (
        <ul aria-label={c.people} className="hub-scroll min-h-0 flex-1 overflow-y-auto">
          {people.map((p) => (
            <li key={p.key} className="border-b border-line last:border-0">
              <Link
                href={listHref(state, { person: p.key, threadId: undefined })} prefetch={false} scroll={false}
                aria-current={p.key === current ? "true" : undefined}
                className={`hub-row flex items-start gap-3 px-4 py-3 ${p.key === current ? "lg:bg-surface-2" : ""}`}
              >
                <Mark person={p} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                    <time dateTime={p.last.sentAt} className="flex-none text-[12.5px] text-ink-faint tabular-nums">{shortTime(p.last.sentAt, new Date(now))}</time>
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <span className="hub-chip" data-tone={TONE[p.last.state]}>{c.last[p.last.state]}</span>
                    {p.missing > 0 && <span className="hub-chip" data-tone="hold">{fill(c.missingCount, { n: p.missing })}</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={state.q ? copy.empty.search : c.empty} text={state.q ? copy.empty.searchText : c.emptyText} />
      )}
    </div>
  );
}

function ReportItem({ item, href, thread }: { item: Report; href: string; thread: Thread | null }) {
  const { copy, now } = useMail();
  const c = copy.reports;
  const open = thread?.id === item.threadId;
  const message = open ? thread.messages[0] : undefined;
  return (
    <div className="rounded-[16px] bg-[var(--glass-2)] shadow-[inset_0_0_0_1px_var(--line)]">
      <Link
        href={href} prefetch={false} scroll={false} aria-expanded={open}
        className="hub-row flex items-center gap-3 rounded-[16px] px-4 py-3"
      >
        <span className="min-w-0 flex-1 xl:flex xl:items-center xl:gap-3">
          <span className="block min-w-0 xl:flex-1">
            <span className="block font-semibold first-letter:uppercase">{item.period ? periodLabel(item.period) : c.noPeriod}</span>
            <span className="block truncate text-[13px] text-ink-soft">
              {item.kind === "other" ? item.subject : c.kinds[item.kind]}
            </span>
          </span>
          <time dateTime={item.sentAt} className="block flex-none text-[12.5px] text-ink-faint tabular-nums">{fill(c.sentAt, { when: shortTime(item.sentAt, new Date(now)) })}</time>
        </span>
        <span className="hub-chip flex-none" data-tone={TONE[item.state]}>{c.states[item.state]}</span>
        <ChevronDown size={16} strokeWidth={1.75} className={`flex-none text-ink-faint transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </Link>
      <AnimatePresence initial={false}>
        {open && message && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }} className="overflow-hidden"
          >
            <div className="grid gap-5 border-t border-line px-4 py-4 xl:grid-cols-[minmax(0,1fr)_240px]">
              <div className="min-w-0">
                <h4 className="mb-2 font-semibold break-words">{message.subject}</h4>
                <p className="hub-letter whitespace-pre-line text-ink-soft">{message.bodyText || copy.thread.noText}</p>
                {message.files.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{message.files.map((f) => <FileChip key={f.id} file={f} />)}</div>}
              </div>
              <div className="grid content-start gap-4">
                <Tracking thread={thread} />
                <Link href={`/poczta?w=${thread.id}`} prefetch={false} className="hub-btn">
                  <MailOpen size={16} strokeWidth={1.75} /> {c.openMail}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Справа вместо переписки: месяцы сверху вниз, в каждом рапорты за этот месяц и пропуски. */
export function ReportTimeline({ person, state, thread }: { person: ReportClient; state: ListState; thread: Thread | null }) {
  const { copy } = useMail();
  const c = copy.reports;
  return (
    <article aria-labelledby="report-person" className="flex min-h-0 min-w-0 flex-col">
      <header className="flex flex-none items-center gap-3 border-b border-line px-4 py-3.5 lg:px-6">
        <Link href={listHref(state, { person: undefined, threadId: undefined })} aria-label={copy.thread.back} className="hub-btn hub-btn-ghost hub-btn-icon -ml-2 lg:hidden">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <Mark person={person} size={38} />
        <div className="min-w-0 flex-1">
          <h1 id="report-person" className="hub-h truncate text-[18px] leading-snug">{person.clientId ? <Link href={`/klienci/${person.clientId}`} className="hover:underline">{person.name}</Link> : person.name}</h1>
          <p className="truncate text-[13px] text-ink-faint">
            {person.emails.join(", ")}
          </p>
        </div>
      </header>
      <div className="hub-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-8 lg:px-6">
        {person.months.map(({ month, items }, m) => (
          <section key={month} aria-label={monthLabel(month)} className="max-w-[860px]">
            <h2 className="hub-h pt-6 pb-3 text-[16px] first-letter:uppercase">{monthLabel(month)}</h2>
            <ol className="relative grid gap-2.5 pl-7 before:absolute before:top-0 before:bottom-0 before:left-[5px] before:w-px before:bg-line-strong">
              {items.map((x, i) => (
                <motion.li
                  key={x.type === "report" ? x.threadId : `${x.kind}${x.period.from}`} className="relative"
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(m * 2 + i, 8) * 0.04 }}
                >
                  <span
                    aria-hidden
                    className={`absolute top-[21px] -left-7 size-[11px] rounded-full ${x.type === "report" ? DOT[x.state] : "border-2 border-hold bg-[var(--surface)]"}`}
                  />
                  {x.type === "report" ? (
                    <ReportItem
                      item={x} thread={thread}
                      href={listHref(state, { person: person.key, threadId: thread?.id === x.threadId ? undefined : x.threadId })}
                    />
                  ) : (
                    <div className="flex items-center gap-3 rounded-[16px] border border-dashed border-line-strong px-4 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold first-letter:uppercase">{periodLabel(x.period)}</span>
                        <span className="block text-[13px] text-ink-soft">{x.kind !== "other" && c.kinds[x.kind]}</span>
                      </span>
                      <span className="hub-chip" data-tone="hold"><TriangleAlert size={13} strokeWidth={2} /> {x.late ? c.late : c.missing}</span>
                      {person.clientId && x.kind !== "other" && (
                        <Link href={buildHref({ client: person.clientId, kind: x.kind, from: x.period.from })} prefetch={false} className="hub-btn -mr-1">{c.prepareOne}</Link>
                      )}
                    </div>
                  )}
                </motion.li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </article>
  );
}
