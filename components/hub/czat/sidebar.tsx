"use client";

import { useDeferredValue, useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Plus, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { preview, type ChatChannel, type ChatHit } from "@/lib/hub/czat/chat";
import { fill } from "@/lib/hub/fill";
import { shortTime } from "@/lib/hub/poczta/time";
import { plain } from "../dropdown";
import { EASE_MOVE, EASE_OUT, PageTitle } from "../ui";
import { ChannelMark, Presence, shortName, useChat, useNames } from "./context";
import { getJson, useChatLive } from "./live";

const CLIENTS_SHOWN = 8;

/** Счётчик: заметный, если пишут лично мне, иначе спокойный. */
function Count({ channel }: { channel: ChatChannel }) {
  const { copy } = useChat();
  const n = channel.mentions || channel.unread;
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {n > 0 && (
        <motion.span
          key={n}
          initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="cz-count" data-mine={channel.mentions > 0}
        >
          <span aria-hidden>{n > 99 ? "99+" : n}</span>
          <span className="sr-only">{fill(copy.list.unread, { n })}</span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function Row({
  mark, title, active, unread, onClick, children, detail, time,
}: {
  mark: ReactNode; title: string; active: boolean; unread?: boolean; onClick: () => void; children?: ReactNode; detail?: string; time?: string;
}) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-current={active ? "true" : undefined} data-unread={unread} className="cz-row">
        {active && <motion.span layoutId="cz-active" aria-hidden className="cz-active" transition={{ duration: 0.32, ease: EASE_MOVE }} />}
        <span className="relative">{mark}</span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="cz-name min-w-0 flex-1 truncate">{title}</span>
            {time && <span className="flex-none text-[12.5px] text-ink-faint tabular-nums lg:hidden">{time}</span>}
          </span>
          {detail && <span className="block truncate text-[13.5px] text-ink-faint lg:hidden">{detail}</span>}
        </span>
        <span className="relative flex flex-none">{children}</span>
      </button>
    </li>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex h-8 items-center justify-between pr-1 pl-2.5">
        <h2 className="hub-sec">{title}</h2>
        {action}
      </div>
      <ul className="grid gap-px">{children}</ul>
    </section>
  );
}

/** Каналы, люди и клиенты. На телефоне ещё и последнее сообщение, как в мессенджере. */
export function Sidebar({
  current, onOpen, onPerson, onHit, onNewChannel,
}: {
  current: string | null;
  onOpen: (channelId: string) => void;
  onPerson: (personId: string) => void;
  onHit: (hit: ChatHit) => void;
  onNewChannel: () => void;
}) {
  const { copy, me, team, people, now } = useChat();
  const { channels } = useChatLive();
  const { titleOf, nameOf } = useNames();
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const at = new Date(now);
  const searching = query.trim().length > 0;

  const detail = (c: ChatChannel) => {
    if (!c.last) return "";
    const text = preview(c.last.body, people, copy.refs) || copy.list.file;
    if (c.last.authorId === me) return fill(copy.youSaid, { text });
    return c.kind === "direct" ? text : `${nameOf(c.last.authorId)}: ${text}`;
  };
  const row = (c: ChatChannel) => (
    <Row
      key={c.id} mark={<ChannelMark channel={c} size={markSize} />} title={c.kind === "team" ? c.name : titleOf(c)}
      active={c.id === current} unread={c.unread > 0} onClick={() => onOpen(c.id)} detail={detail(c)}
      time={c.last ? shortTime(c.last.at, at) : undefined}
    >
      <Count channel={c} />
    </Row>
  );
  const markSize = 26;

  // Клиенты: сначала где пишут, потом по алфавиту. Хвост без переписки свёрнут.
  const clients = channels
    .filter((c) => c.kind === "client")
    .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? "") || a.name.localeCompare(b.name, "pl"));
  const keep = Math.max(CLIENTS_SHOWN, clients.filter((c) => c.unread > 0).length);
  const shown = all ? clients : clients.filter((c, i) => i < keep || c.id === current);

  return (
    <nav aria-label={copy.list.label} className="flex min-h-0 min-w-0 flex-col gap-3 lg:pt-1">
      <div className="flex items-center gap-2 lg:hidden">
        <div className="min-w-0 flex-1"><PageTitle text={copy.title} /></div>
        <button type="button" onClick={onNewChannel} aria-label={copy.list.newChannel} title={copy.list.newChannel} className="hub-btn hub-btn-pri hub-btn-icon">
          <Plus size={19} strokeWidth={2} />
        </button>
      </div>
      <label className="relative block flex-none">
        <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
        <input
          value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          placeholder={copy.list.search} aria-label={copy.list.search} maxLength={100} autoComplete="off" enterKeyHint="search"
          className="hub-input !rounded-full !pr-10 !pl-9 lg:!h-9"
        />
        {searching && (
          <button type="button" onClick={() => setQuery("")} aria-label={copy.list.clear} className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-ink-faint hover:text-ink">
            <X size={15} strokeWidth={2} />
          </button>
        )}
      </label>
      <div className="hub-scroll grid min-h-0 flex-1 content-start gap-3 lg:overflow-y-auto lg:overscroll-contain">
        {searching ? (
          <Results
            query={query.trim()} found={channels.filter((c) => plain(titleOf(c)).includes(plain(query.trim().replace(/^[#@]/, ""))))}
            row={row} onHit={onHit}
          />
        ) : (
          <>
            <Section
              title={copy.list.channels}
              action={
                <button type="button" onClick={onNewChannel} aria-label={copy.list.newChannel} title={copy.list.newChannel} className="cz-mini max-lg:hidden">
                  <Plus size={16} strokeWidth={2} />
                </button>
              }
            >
              {channels.filter((c) => c.kind === "team").map(row)}
            </Section>
            <Section title={copy.list.people}>
              {team.filter((p) => p.userId !== me).map((p) => {
                const c = channels.find((x) => x.personId === p.userId);
                return c ? row(c) : (
                  <Row key={p.userId} mark={<Presence profile={p} size={markSize} />} title={shortName(p)} active={false} onClick={() => onPerson(p.userId)} />
                );
              })}
            </Section>
            <Section title={copy.list.clients}>
              {shown.map(row)}
              {clients.length === 0 && <li className="px-2.5 text-[13px] text-ink-faint">{copy.list.noClients}</li>}
              {(clients.length > shown.length || all) && clients.length > CLIENTS_SHOWN && (
                <li>
                  <button type="button" onClick={() => setAll(!all)} className="cz-row !text-ink-faint">
                    <ChevronDown size={16} strokeWidth={1.75} className={`mx-[5px] transition-transform duration-200 ${all ? "rotate-180" : ""}`} />
                    <span className="truncate text-[13px]">{all ? copy.list.lessClients : fill(copy.list.moreClients, { n: clients.length })}</span>
                  </button>
                </li>
              )}
            </Section>
          </>
        )}
      </div>
    </nav>
  );
}

function Results({ query, found, row, onHit }: { query: string; found: ChatChannel[]; row: (c: ChatChannel) => ReactNode; onHit: (hit: ChatHit) => void }) {
  const { copy, people, now } = useChat();
  const { channels } = useChatLive();
  const { nameOf, titleOf } = useNames();
  const wanted = useDeferredValue(query);
  const [result, setResult] = useState<{ query: string; hits: ChatHit[] }>({ query: "", hits: [] });
  useEffect(() => {
    if (wanted.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      getJson<ChatHit[]>(`szukaj?q=${encodeURIComponent(wanted)}`, stop.signal)
        .then((hits) => setResult({ query: wanted, hits: hits ?? [] }))
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [wanted]);
  const waiting = query.length >= 2 && result.query !== query;
  const hits = query.length >= 2 ? result.hits : [];
  if (!found.length && !hits.length) {
    return <p role="status" className="px-2.5 py-2 text-ink-faint">{waiting ? copy.list.searching : fill(copy.list.nothing, { q: query })}</p>;
  }
  return (
    <>
      {found.length > 0 && <Section title={copy.list.found}>{found.map(row)}</Section>}
      {hits.length > 0 && (
        <Section title={copy.list.messages}>
          {hits.map((h) => {
            const channel = channels.find((c) => c.id === h.channelId);
            return (
              <li key={h.id}>
                <button type="button" onClick={() => onHit(h)} className="cz-hit">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(h.authorId)}</span>
                    <span className="flex-none text-[12px] text-ink-faint tabular-nums">{shortTime(h.createdAt, new Date(now))}</span>
                  </span>
                  <Snippet text={preview(h.body, people, copy.refs) || copy.list.file} query={query} />
                  {channel && <span className="block truncate text-[12.5px] text-ink-faint">{titleOf(channel)}</span>}
                </button>
              </li>
            );
          })}
        </Section>
      )}
    </>
  );
}

/** Кусок сообщения вокруг найденного, само найденное выделено. */
function Snippet({ text, query }: { text: string; query: string }) {
  // plain сохраняет длину: польские буквы в NFC занимают один знак.
  const nfc = text.normalize("NFC");
  const at = plain(nfc).length === nfc.length ? plain(nfc).indexOf(plain(query)) : -1;
  if (at < 0) return <span className="line-clamp-2 text-[13.5px] text-ink-soft">{text}</span>;
  const from = at > 40 ? at - 30 : 0;
  return (
    <span className="line-clamp-2 text-[13.5px] break-words text-ink-soft">
      {from > 0 && "…"}
      {nfc.slice(from, at)}
      <mark className="rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent-text)]">{nfc.slice(at, at + query.length)}</mark>
      {nfc.slice(at + query.length)}
    </span>
  );
}
