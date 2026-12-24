"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ChevronLeft, PanelRight, Settings2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { continues, type ChatChannel, type ChatMessage, type ChatPage } from "@/lib/hub/czat/chat";
import { fill } from "@/lib/hub/fill";
import { daysBetween, warsawDay } from "@/lib/hub/poczta/time";
import { stageName } from "../klienci/shared";
import { EASE_OUT, Empty } from "../ui";
import type { ComposerHandle } from "./composer";
import { ChannelMark, useChat, useNames } from "./context";
import { Feed, type FeedHandle } from "./feed";
import { useChatLive } from "./live";
import { MessageRow, type MessageHandlers } from "./message";

function useDayLabel() {
  const { copy, now } = useChat();
  return (iso: string) => {
    const at = new Date(now);
    const d = new Date(iso);
    const days = daysBetween(d, at);
    if (days <= 0) return copy.days.today;
    if (days === 1) return copy.days.yesterday;
    const year = warsawDay(d).slice(0, 4) !== warsawDay(at).slice(0, 4);
    return new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", weekday: "long", day: "numeric", month: "long", ...(year && { year: "numeric" }) }).format(d);
  };
}

/** Кто печатает: место под строку есть всегда, лента не прыгает. */
export function Typing({ names }: { names: string[] }) {
  const { copy } = useChat();
  return (
    <div aria-live="polite" className="h-5 flex-none px-4 text-[12.5px] text-ink-faint lg:px-5">
      <AnimatePresence>
        {names.length > 0 && (
          <motion.span
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.2, ease: EASE_OUT }} className="flex h-full items-center gap-2"
          >
            <span aria-hidden className="cz-dots"><i /><i /><i /></span>
            <span className="truncate">{fill(names.length > 1 ? copy.typing.many : copy.typing.one, { who: names.join(", ") })}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Файлы, брошенные на разговор, попадают в поле сообщения. */
export function DropZone({ composer, className, children }: { composer: React.RefObject<ComposerHandle | null>; className: string; children: ReactNode }) {
  const { copy } = useChat();
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const files = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  const leave = () => {
    depth.current = 0;
    setOver(false);
  };
  return (
    <div
      className={`relative ${className}`}
      onDragEnter={(e) => files(e) && (depth.current++, setOver(true))}
      onDragLeave={(e) => files(e) && --depth.current <= 0 && leave()}
      onDragOver={(e) => files(e) && e.preventDefault()}
      onDrop={(e) => {
        if (!files(e)) return;
        e.preventDefault();
        leave();
        composer.current?.addFiles([...e.dataTransfer.files]);
      }}
    >
      {children}
      <div aria-hidden={!over} data-on={over} className="cz-drop">{copy.room.drop}</div>
    </div>
  );
}

export function Conversation({
  channel, page, mark, isFresh, target, typing, composerRef, composer, hideInfo, on, onBack, onOlder, onNewer, onLatest, onBottom, onInfo, onSettings,
}: {
  channel: ChatChannel;
  page: ChatPage | undefined;
  /** Докуда было прочитано при открытии: отсюда черта «Nowe». */
  mark: string | null;
  /** В ветке под сообщением есть ответы, которых я не видел. */
  isFresh: (m: ChatMessage) => boolean;
  target: string | null;
  typing: string[];
  composerRef: React.RefObject<ComposerHandle | null>;
  composer: ReactNode;
  hideInfo: boolean;
  on: MessageHandlers;
  onBack: () => void;
  onOlder: () => void;
  onNewer: () => void;
  onLatest: () => Promise<void>;
  onBottom: (atBottom: boolean) => void;
  onInfo: () => void;
  onSettings: () => void;
}) {
  const { copy, me, clientCopy } = useChat();
  const { online, connected } = useChatLive();
  const { titleOf } = useNames();
  const dayLabel = useDayLabel();
  const c = copy.room;
  const feed = useRef<FeedHandle>(null);
  const [bottom, setBottom] = useState(true);
  const items = page?.items ?? [];
  const last = items.at(-1);
  const name = titleOf(channel);
  // Всё, что новее последнего сообщения при открытии, въезжает с анимацией.
  const [since, setSince] = useState<string | null>(page ? (last?.createdAt ?? "") : null);
  if (since === null && page) setSince(last?.createdAt ?? "");

  // Своё сообщение всегда видно, даже если читали выше.
  const sentId = last?.authorId === me && last.state === "sending" ? last.id : null;
  useEffect(() => {
    if (sentId) feed.current?.toBottom();
  }, [sentId]);
  const reached = useRef<string | null>(null);
  useEffect(() => {
    if (target && target !== reached.current && page && feed.current?.toMessage(target)) reached.current = target;
  }, [target, page]);

  const firstNew = mark ? items.find((m) => m.createdAt > mark && m.authorId !== me)?.id : undefined;
  const days: { day: string; items: { m: ChatMessage; compact: boolean }[] }[] = [];
  items.forEach((m, i) => {
    const day = warsawDay(new Date(m.createdAt));
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    const group = days.at(-1)!;
    group.items.push({ m, compact: group.items.length > 0 && m.id !== firstNew && continues(items[i - 1], m) });
  });

  const kind = channel.kind === "team" ? "Team" : channel.kind === "client" ? "Client" : "Direct";
  const sub = !connected ? copy.offline
    : channel.kind === "client" ? stageName(channel.stage ?? 0, clientCopy)
    : channel.kind === "team" ? c.team
    : online.includes(channel.personId ?? "") ? copy.online : copy.away;
  const below = !bottom || page?.after;

  return (
    <DropZone composer={composerRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-[60px] flex-none items-center gap-3 border-b border-line px-3 lg:h-14 lg:px-5">
        <button type="button" onClick={onBack} aria-label={copy.back} className="hub-btn hub-btn-ghost hub-btn-icon -mr-2 -ml-1 lg:hidden">
          <ChevronLeft size={20} strokeWidth={1.75} />
        </button>
        <ChannelMark channel={channel} size={32} />
        <div className="min-w-0 flex-1">
          <h1 className="hub-h truncate text-[17px] leading-tight">{channel.kind === "team" ? channel.name : name}</h1>
          <p role={connected ? undefined : "status"} className={`truncate text-[12.5px] ${connected ? "text-ink-faint" : "text-hold"}`}>{sub}</p>
        </div>
        {channel.kind === "client" && (
          <button type="button" onClick={onInfo} aria-label={c.info} title={c.info} aria-pressed={!hideInfo} className="hub-btn hub-btn-ghost hub-btn-icon">
            <PanelRight size={18} strokeWidth={1.75} />
          </button>
        )}
        {channel.kind === "team" && (
          <button type="button" onClick={onSettings} aria-label={c.settings} title={c.settings} className="hub-btn hub-btn-ghost hub-btn-icon">
            <Settings2 size={18} strokeWidth={1.75} />
          </button>
        )}
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <Feed
          ref={feed} label={fill(c.label, { name })} lastId={last?.id} firstId={items[0]?.id} onTop={page?.before ? onOlder : undefined}
          onBottom={(b) => {
            setBottom(b);
            onBottom(b);
          }}
        >
          {page && !page.before && (
            <div className="px-4 pt-6 pb-4 lg:px-5">
              <span className="inline-block"><ChannelMark channel={channel} size={44} /></span>
              <h2 className="hub-h mt-2 text-[20px]">{fill(c[`empty${kind}`], { name: channel.kind === "team" ? channel.name : name })}</h2>
              <p className="mt-0.5 max-w-[52ch] text-ink-soft">{c[`empty${kind}Text`]}</p>
            </div>
          )}
          {page?.before && <p className="py-4 text-center text-[13px] text-ink-faint">{c.older}</p>}
          {days.map((d) => (
            <section key={d.day} data-day={dayLabel(d.items[0].m.createdAt)}>
              <h3 className="cz-day"><span>{dayLabel(d.items[0].m.createdAt)}</span></h3>
              <ol>
                {d.items.map(({ m, compact }) => (
                  <Row key={m.id} mark={m.id === firstNew ? c.newMark : null}>
                    <MessageRow
                      message={m} compact={compact} flash={m.id === target} animate={since !== null && !page?.after && m.createdAt > since}
                      fresh={isFresh(m)} on={on}
                    />
                  </Row>
                ))}
              </ol>
            </section>
          ))}
          {page?.after && (
            <div className="grid justify-items-center py-3"><button type="button" onClick={onNewer} className="hub-btn">{c.newer}</button></div>
          )}
          {!page && <p role="status" className="py-10 text-center text-ink-faint">{c.loading}</p>}
        </Feed>
        <AnimatePresence>
          {below && items.length > 0 && (
            <motion.button
              type="button" initial={{ opacity: 0, y: 12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.12 } }}
              transition={{ duration: 0.26, ease: EASE_OUT }} className="hub-float cz-latest"
              onClick={async () => {
                if (page?.after) await onLatest();
                feed.current?.toBottom(!page?.after);
              }}
            >
              <ArrowDown size={15} strokeWidth={2} />
              {channel.unread > 0 ? fill(c.newBelow, { n: channel.unread }) : c.latest}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <Typing names={typing} />
      <div className="flex-none px-3 pb-3 max-lg:pb-[max(10px,env(safe-area-inset-bottom))] lg:px-4 lg:pb-4">{composer}</div>
    </DropZone>
  );
}

function Row({ mark, children }: { mark: string | null; children: ReactNode }) {
  return (
    <>
      {mark && <li className="cz-new"><span>{mark}</span></li>}
      {children}
    </>
  );
}

export function NoConversation() {
  const { copy } = useChat();
  return <div className="grid flex-1 place-items-center"><Empty title={copy.room.gone} text={copy.room.goneText} /></div>;
}
