"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { clock, daysBetween, messageTime, shortTime } from "@/lib/hub/poczta/time";
import { FILTERS, type Filter, type Folder, type ThreadRow } from "@/lib/hub/poczta/types";
import { Empty, Segmented } from "../ui";
import { BoxAvatar, fill, useMail } from "./context";

export type ListState = { folder: Folder; boxId?: string; filter: Filter; q: string; limit: number; threadId?: string };

export function listHref(state: ListState, patch: Partial<ListState>) {
  const s = { ...state, ...patch };
  const p = new URLSearchParams();
  if (s.boxId) p.set("s", s.boxId);
  else if (s.folder !== "wszystkie") p.set("f", s.folder);
  if (s.filter !== "wszystkie") p.set("filtr", s.filter);
  if (s.q) p.set("q", s.q);
  if (s.limit > 60) p.set("n", String(s.limit));
  if (s.threadId) p.set("w", s.threadId);
  const query = p.toString();
  return query ? `/poczta?${query}` : "/poczta";
}

/** Метка: одна, самая важная для следующего шага. Плюс «без ответа», если письмо лежит давно. */
function useTags(row: ThreadRow) {
  const { copy, now } = useMail();
  const c = copy.row;
  const days = daysBetween(new Date(row.at), new Date(now));
  const tags: Array<{ text: string; tone?: "ok" | "hold" | "urgent" | "accent" }> = [];
  if (row.status === "scheduled") tags.push({ text: fill(c.leaves, { when: whenText(row.at, now) }), tone: "accent" });
  else if (row.status === "bounced") tags.push({ text: c.bounced, tone: "urgent" });
  else if (row.waiting) tags.push({ text: days > 0 ? fill(c.waitingDays, { n: days }) : c.waiting, tone: days > 0 ? "hold" : undefined });
  else if (row.status === "sent") {
    if (row.opened) tags.push({ text: row.opened > 1 ? fill(c.openedTimes, { n: row.opened }) : c.opened, tone: "accent" });
    else if (row.delivered) tags.push({ text: c.delivered, tone: "ok" });
    if (row.category === "mail" && days >= 3) tags.push({ text: fill(c.noReply, { n: days }) });
  }
  return tags;
}

/** Будущий момент: «pt. 08:00» или «4 sty, 08:00». */
export function whenText(iso: string, now: string) {
  const d = new Date(iso);
  const days = daysBetween(new Date(now), d);
  if (days === 0) return clock(d);
  if (days > 0 && days < 7)
    return `${new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "Europe/Warsaw" }).format(d)} ${clock(d)}`;
  return messageTime(iso, now ? new Date(now) : d);
}

function Pending() {
  const { pending } = useLinkStatus();
  return <span data-pending={pending || undefined} hidden />;
}

function Row({ row, href, on }: { row: ThreadRow; href: string; on: boolean }) {
  const { copy, boxes, now } = useMail();
  const c = copy.row;
  const tags = useTags(row);
  const box = boxes.find((b) => b.id === row.boxId);
  const to = row.recipients[0];
  const name =
    row.direction === "in" ? row.fromName || row.fromEmail
    : row.category !== "mail" ? row.fromEmail
    : `${c.you} ${c.to}: ${to ? to.name || to.email : c.noRecipient}`;
  return (
    <li className="border-b border-line last:border-0">
      <Link
        href={href}
        prefetch={false}
        scroll={false}
        aria-current={on ? "true" : undefined}
        className={`hub-row relative block px-4 py-3 has-[[data-pending]]:bg-surface-2 ${on ? "bg-surface-2" : ""}`}
      >
        <Pending />
        <span className="flex items-center gap-2.5">
          <span className="relative">
            <BoxAvatar box={box} />
            {row.unread && (
              <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-accent shadow-[0_0_0_2px_var(--bg)]">
                <span className="sr-only">{c.unread}</span>
              </span>
            )}
          </span>
          <span className={`min-w-0 flex-1 truncate ${row.unread ? "font-semibold" : "text-ink-soft"}`}>{name}</span>
          <time dateTime={row.at} className="flex-none text-[12.5px] text-ink-faint tabular-nums">
            {row.status === "scheduled" ? "" : shortTime(row.at, new Date(now))}
          </time>
        </span>
        <span className={`mt-1 block truncate ${row.unread ? "font-semibold" : ""}`}>{row.subject || c.noSubject}</span>
        <span className="block truncate text-[13px] text-ink-faint">{row.snippet}</span>
        {(row.clientName || tags.length > 0) && (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {row.clientName && <span className="hub-chip max-w-[180px]"><span className="truncate">{row.clientName}</span></span>}
            {tags.map((tag) => (
              <span key={tag.text} className="hub-chip" data-tone={tag.tone}>
                {tag.text}
              </span>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}

function SearchBox({ state }: { state: ListState }) {
  const { copy } = useMail();
  const router = useRouter();
  const [value, setValue] = useState(state.q);
  const [, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (q: string, delay = 250) => {
    setValue(q);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => start(() => router.replace(listHref(state, { q: q.trim(), limit: 60 }), { scroll: false })), delay,
    );
  };
  return (
    <div role="search" className="relative">
      <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
      <input
        type="text" enterKeyHint="search" value={value} onChange={(e) => go(e.target.value)} placeholder={copy.search}
        aria-label={copy.search} className="hub-input px-10" style={{ paddingLeft: 38, paddingRight: 38 }}
      />
      {value && (
        <button
          type="button" onClick={() => go("", 0)} aria-label={copy.searchClear}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-ink-faint hover:text-ink"
        >
          <X size={15} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

export function ThreadList({ rows, state }: { rows: ThreadRow[]; state: ListState }) {
  const { copy } = useMail();
  const router = useRouter();
  const [, start] = useTransition();
  const e = copy.empty;
  const filtered = state.q || state.filter !== "wszystkie";
  const [title, text] = filtered
    ? [e.search, e.searchText]
    : state.boxId ? [e.wszystkie, e.wszystkieText]
    : state.folder === "wszystkie" ? [e.wszystkie, e.wszystkieText]
    : state.folder === "odpowiedz" ? [e.odpowiedz, e.odpowiedzText]
    : state.folder === "szkice" ? [e.szkice, e.szkiceText]
    : state.folder === "zaplanowane" ? [e.zaplanowane, e.zaplanowaneText]
    : [e.folder, undefined];
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-none flex-col gap-2.5 border-b border-line p-3">
        <SearchBox key={`${state.folder}${state.boxId ?? ""}`} state={state} />
        <Segmented
          label={copy.filters.label}
          items={FILTERS.map((id) => ({ id, label: copy.filters[id] }))}
          value={state.filter}
          onChange={(filter) => start(() => router.replace(listHref(state, { filter, limit: 60 }), { scroll: false }))}
        />
      </div>
      {rows.length ? (
        <div className="hub-scroll min-h-0 flex-1 overflow-y-auto">
          <ul>
            {rows.map((row) => (
              <Row key={row.id} row={row} on={row.id === state.threadId} href={listHref(state, { threadId: row.id })} />
            ))}
          </ul>
          {rows.length >= state.limit && (
            <div className="p-3 text-center">
              <Link href={listHref(state, { limit: state.limit + 60 })} scroll={false} prefetch={false} className="hub-btn hub-btn-ghost">
                {copy.more}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <Empty title={title} text={text} />
      )}
    </div>
  );
}
