"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { continues, type ChatMessage } from "@/lib/hub/czat/chat";
import type { ClientLink } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { dueTag, warsawToday, type HubTask, type TaskStatus } from "@/lib/hub/tasks";
import { patchTask } from "@/lib/hub/tasks-actions";
import { LINK_ICON, linkName } from "../klienci/shared";
import { CheckButton } from "../tasks/shared";
import { EASE_OUT, useToast } from "../ui";
import type { ComposerHandle } from "./composer";
import { ChannelMark, useChat, useNames } from "./context";
import { DropZone, Typing } from "./conversation";
import { Feed, type FeedHandle } from "./feed";
import { getJson, useChatLive } from "./live";
import { MessageRow, repliesText, type MessageHandlers } from "./message";

function Head({ title, close, onClose, children }: { title: string; close: string; onClose: () => void; children?: ReactNode }) {
  return (
    <header className="flex h-[60px] flex-none items-center gap-2 border-b border-line pr-2 pl-4 lg:h-14">
      <h2 className="hub-h min-w-0 flex-1 truncate text-[16px]">{title}</h2>
      {children}
      <button type="button" onClick={onClose} aria-label={close} title={close} className="hub-btn hub-btn-ghost hub-btn-icon"><X size={18} strokeWidth={1.75} /></button>
    </header>
  );
}

/** Ветка: первое сообщение, ответы и своё поле ввода. */
export function ThreadPanel({
  items, typing, composerRef, composer, on, onClose,
}: {
  items: ChatMessage[] | null | undefined;
  typing: string[];
  composerRef: React.RefObject<ComposerHandle | null>;
  composer: ReactNode;
  on: MessageHandlers;
  onClose: () => void;
}) {
  const { copy } = useChat();
  const feed = useRef<FeedHandle>(null);
  const root = items?.[0];
  const replies = items?.slice(1) ?? [];
  const last = replies.at(-1);
  const [since, setSince] = useState<string | null>(items ? (last?.createdAt ?? "") : null);
  if (since === null && items) setSince(last?.createdAt ?? "");
  const sentId = last?.state === "sending" ? last.id : null;
  useEffect(() => {
    if (sentId) feed.current?.toBottom();
  }, [sentId]);
  return (
    <DropZone composer={composerRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Head title={copy.thread.title} close={copy.thread.close} onClose={onClose} />
      <Feed ref={feed} label={copy.thread.title} lastId={last?.id ?? root?.id} firstId={root?.id}>
        {items === undefined && <p role="status" className="p-4 text-ink-faint">{copy.thread.loading}</p>}
        {items === null && <p role="status" className="p-4 text-ink-faint">{copy.room.gone}</p>}
        {root && (
          <ol className="py-2">
            <MessageRow message={root} compact={false} thread on={on} />
            {replies.length ? <li className="cz-split">{repliesText(replies.length, copy.message.replies)}</li> : <li className="px-4 pt-3 text-[13px] text-ink-faint">{copy.thread.empty}</li>}
            {replies.map((m, i) => (
              <MessageRow key={m.id} message={m} compact={continues(replies[i - 1], m)} thread animate={since !== null && m.createdAt > since} on={on} />
            ))}
          </ol>
        )}
      </Feed>
      <Typing names={typing} />
      <div className="flex-none px-3 pb-3 max-lg:pb-[max(10px,env(safe-area-inset-bottom))]">{composer}</div>
    </DropZone>
  );
}

type Card = {
  client: { id: string; name: string; about: string; ownerId: string | null; links: ClientLink[] };
  tasks: Pick<HubTask, "id" | "title" | "status" | "dueOn" | "assigneeId">[];
};

/** Клиент рядом с разговором: ссылки и открытые задачи. */
export function ClientSide({ clientId, stage, onClose }: { clientId: string; stage: number | null; onClose: () => void }) {
  const { copy, clientCopy, now, ui } = useChat();
  const { nameOf } = useNames();
  const { channels, subscribe } = useChatLive();
  const toast = useToast();
  const c = copy.client;
  const [card, setCard] = useState<Card | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    let stale = false;
    const load = () => getJson<Card>(`klient?id=${clientId}`).then((x) => void (!stale && x && setCard(x))).catch(() => {});
    void load();
    // Из сообщения сделали задачу → она сразу появляется и здесь.
    const channelId = channels.find((x) => x.clientId === clientId)?.id;
    const off = subscribe((e) => {
      if (e.kind === "resync" || (e.kind === "message" && e.channel === channelId)) void load();
    });
    return () => {
      stale = true;
      off();
    };
  }, [clientId, subscribe]); // eslint-disable-line react-hooks/exhaustive-deps

  const complete = async (id: string, title: string, status: TaskStatus) => {
    const back = () => setHidden((h) => h.filter((x) => x !== id));
    setHidden((h) => [...h, id]);
    const result = await patchTask(id, { status: "done" }).catch(() => ({ ok: false }) as const);
    if (!result.ok) {
      back();
      return toast(ui.failed);
    }
    toast(fill(c.done, { title }), () => void patchTask(id, { status }).then(back));
  };
  const tasks = card?.tasks.filter((t) => !hidden.includes(t.id)) ?? [];
  const today = warsawToday(new Date(now));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Head title={copy.room.info} close={c.close} onClose={onClose} />
      {card && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }} className="hub-scroll grid min-h-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain p-4">
          <div>
            <Link href={`/klienci/${clientId}`} title={c.open} className="group flex items-center gap-3">
              <ChannelMark channel={{ kind: "client", name: card.client.name, personId: null, stage }} size={40} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 font-semibold group-hover:underline"><span className="truncate">{card.client.name}</span><ArrowUpRight size={14} strokeWidth={2} className="flex-none text-ink-faint" /></span>
                <span className="block truncate text-[13px] text-ink-faint">{card.client.ownerId ? fill(c.owner, { name: nameOf(card.client.ownerId) }) : card.client.about}</span>
              </span>
            </Link>
            {card.client.links.length > 0 && (
              <ul aria-label={c.links} className="mt-3.5 flex flex-wrap gap-1.5">
                {card.client.links.map((l) => {
                  const Icon = LINK_ICON[l.kind];
                  const label = linkName(l, clientCopy);
                  return (
                    <li key={l.kind + l.url}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="hub-btn hub-btn-icon"><Icon size={16} strokeWidth={1.75} /></a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <section>
            <h3 className="hub-sec mb-1">{c.tasks}</h3>
            {tasks.length === 0 && <p className="text-ink-faint">{c.noTasks}</p>}
            <ul>
              <AnimatePresence initial={false}>
                {tasks.map((t) => {
                  const due = dueTag(t.dueOn, today);
                  return (
                    <motion.li
                      key={t.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: EASE_OUT }} className="overflow-hidden border-b border-line last:border-0"
                    >
                      <div className="flex items-start gap-3 py-2.5 pl-0.5">
                        <span className="pt-px"><CheckButton done={false} label={fill(c.complete, { title: t.title })} onClick={() => complete(t.id, t.title, t.status)} /></span>
                        <span className="min-w-0 flex-1">
                          <Link href={`/zadania?z=${t.id}`} className="block break-words hover:underline">{t.title}</Link>
                          <span className="block text-[12.5px] text-ink-faint">
                            {[t.assigneeId && nameOf(t.assigneeId), due && (due.kind === "date" ? due.label : due.kind === "overdue" ? fill(copy.refs.overdue, { n: due.days }) : copy.refs[due.kind])].filter(Boolean).join(", ")}
                          </span>
                        </span>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </section>
        </motion.div>
      )}
    </div>
  );
}
