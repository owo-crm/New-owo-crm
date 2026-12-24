"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import {
  Copy, Download, Ellipsis, FileText, Link2, Mail, MessageSquareReply, Pencil, SquareCheckBig, SquarePlus, Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  EVERYONE, INLINE_IMAGES, REACTIONS, fileSize, refHref, tokenize, withoutCardLines, type ChatFile, type ChatMessage, type ChatRef,
} from "@/lib/hub/czat/chat";
import { LIVE, percent } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { clock, shortTime } from "@/lib/hub/poczta/time";
import { dueTag, warsawToday } from "@/lib/hub/tasks";
import { Avatar } from "../avatar";
import { ClientTile, stageName } from "../klienci/shared";
import { EASE_OUT, Modal } from "../ui";
import { useChat, useNames } from "./context";

export type MessageHandlers = {
  onReact: (m: ChatMessage, emoji: string) => void;
  onReply: (m: ChatMessage) => void;
  onTask: (m: ChatMessage) => void;
  onEdit: (m: ChatMessage) => void;
  onDelete: (m: ChatMessage) => void;
  onCopy: (m: ChatMessage, what: "text" | "link") => void;
  onRetry: (m: ChatMessage) => void;
  onDiscard: (m: ChatMessage) => void;
  /** anchor пуст = лист снизу (касание). */
  onMenu: (m: ChatMessage, anchor: DOMRect | null) => void;
};

function Body({ message }: { message: ChatMessage }) {
  const { people, me, copy } = useChat();
  const text = withoutCardLines(message.body, message.refs);
  if (!text) return null;
  return (
    <p className="cz-text">
      {tokenize(text).map((t, i) => {
        if (t.type === "text") return t.text;
        if (t.type === "link") return <a key={i} href={t.url} target="_blank" rel="noopener noreferrer" className="cz-link">{t.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>;
        if (t.type === "mention") {
          return <span key={i} className="cz-mention" data-me={t.id === me || t.id === EVERYONE}>@{people.find((p) => p.id === t.id)?.name ?? copy.someone}</span>;
        }
        const card = message.refs.find((r) => r.id === t.id);
        return <Link key={i} href={refHref(t)} className="cz-link">{card?.title || copy.refs[t.kind]}</Link>;
      })}
      {message.editedAt && <span className="text-[12px] whitespace-nowrap text-ink-faint"> ({copy.message.edited})</span>}
    </p>
  );
}

function Files({ files }: { files: ChatFile[] }) {
  const images = files.filter((f) => INLINE_IMAGES.includes(f.mime));
  const rest = files.filter((f) => !INLINE_IMAGES.includes(f.mime));
  return (
    <>
      {images.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {images.map((f) => (
            // Высота известна заранее: лента не прыгает, пока картинка грузится.
            <a key={f.id} href={`/czat/plik/${f.id}`} target="_blank" rel="noopener noreferrer" title={f.name} className="cz-image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/czat/plik/${f.id}`} alt={f.name} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      {rest.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {rest.map((f) => (
            <a key={f.id} href={`/czat/plik/${f.id}`} download={f.name} className="cz-card group/file">
              <FileText size={18} strokeWidth={1.75} className="flex-none text-ink-faint" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{f.name}</span>
                <span className="block text-[12.5px] text-ink-faint">{fileSize(f.size)}</span>
              </span>
              <Download size={16} strokeWidth={1.75} className="flex-none text-ink-faint" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

/** Задача, клиент или письмо по ссылке: видно, что это и в каком состоянии. */
function RefCard({ card }: { card: ChatRef }) {
  const { copy, clientCopy, taskStatus, now } = useChat();
  const { nameOf } = useNames();
  let icon: ReactNode;
  let note: string;
  if (card.kind === "client") {
    icon = <ClientTile client={{ name: card.title, stage: card.stage }} size={30} />;
    note = `${stageName(card.stage, clientCopy)}${card.stage < LIVE ? `, ${percent(card.stage)}%` : ""}`;
  } else if (card.kind === "task") {
    const due = card.status === "done" ? null : dueTag(card.dueOn, warsawToday(new Date(now)));
    icon = <SquareCheckBig size={18} strokeWidth={1.75} className={`flex-none ${card.status === "done" ? "text-ok" : "text-ink-faint"}`} />;
    note = [
      taskStatus[card.status],
      card.assigneeId && nameOf(card.assigneeId),
      due && (due.kind === "date" ? due.label : due.kind === "overdue" ? fill(copy.refs.overdue, { n: due.days }) : copy.refs[due.kind]),
      card.note,
    ].filter(Boolean).join(", ");
  } else {
    icon = <Mail size={18} strokeWidth={1.75} className="flex-none text-ink-faint" />;
    note = [copy.refs.mail, card.note].filter(Boolean).join(", ");
  }
  return (
    <Link href={refHref(card)} className="cz-card">
      {icon}
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-semibold ${card.kind === "task" && card.status === "done" ? "text-ink-faint line-through" : ""}`}>
          {card.title || copy.refs.noSubject}
        </span>
        <span className="block truncate text-[12.5px] text-ink-faint">{note}</span>
      </span>
    </Link>
  );
}

function Reactions({ message, on }: { message: ChatMessage; on: MessageHandlers }) {
  const { me } = useChat();
  const { nameOf } = useNames();
  return (
    <AnimatePresence initial={false}>
      {message.reactions.length > 0 && (
        <motion.div
          initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          <div className="flex flex-wrap gap-1 pt-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {message.reactions.map((r) => {
                const mine = r.users.includes(me);
                const who = r.users.map(nameOf).join(", ");
                return (
                  <motion.button
                    key={r.emoji} type="button" layout aria-pressed={mine} aria-label={`${r.emoji} ${who}`} title={who} onClick={() => on.onReact(message, r.emoji)}
                    initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.32, ease: EASE_OUT }} className="cz-reaction"
                  >
                    <span className="text-[14px] leading-none">{r.emoji}</span>
                    <motion.span key={r.users.length} initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="tabular-nums">
                      {r.users.length}
                    </motion.span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const plural = new Intl.PluralRules("pl-PL");
export function repliesText(n: number, copy: { one: string; few: string; many: string }) {
  const form = plural.select(n);
  return fill(form === "one" ? copy.one : form === "few" ? copy.few : copy.many, { n });
}

/** Сообщение. compact: продолжение предыдущего от того же человека, без имени и аватара. */
export function MessageRow({
  message: m, compact, thread, fresh, flash, animate, on,
}: {
  message: ChatMessage;
  compact: boolean;
  /** Внутри ветки: без счётчика ответов и кнопки «ответить». */
  thread?: boolean;
  /** Под сообщением есть ответы, которых я ещё не видел. */
  fresh?: boolean;
  /** Открыто по ссылке или из поиска: коротко подсвечивается. */
  flash?: boolean;
  /** Пришло при открытой ленте. */
  animate?: boolean;
  on: MessageHandlers;
}) {
  const { copy, me, team, now } = useChat();
  const { person, nameOf } = useNames();
  const c = copy.message;
  const author = person(m.authorId);
  const mine = m.authorId === me;
  const forMe = !mine && (m.body.includes(`<@${me}>`) || m.body.includes(`<@${EVERYONE}>`));
  const time = clock(new Date(m.createdAt));
  const ready = !m.state && !m.deleted;
  const row = useRef<HTMLLIElement>(null);
  return (
    <motion.li
      ref={row} data-id={m.id} data-compact={compact} data-forme={forMe} data-flash={flash} data-state={m.state}
      initial={animate ? { opacity: 0, y: mine ? 18 : 0, x: mine ? 0 : -10 } : false}
      animate={{ opacity: 1, y: 0, x: 0 }} transition={{ duration: 0.34, ease: EASE_OUT }}
      className="cz-msg group/msg"
      // Касание открывает действия листом снизу; мышью они появляются справа при наведении.
      onClick={(e) => {
        if (!ready || matchMedia("(hover: hover)").matches || (e.target as Element).closest("a, button")) return;
        if (getSelection()?.isCollapsed === false) return;
        on.onMenu(m, null);
      }}
    >
      {compact ? <time dateTime={m.createdAt} className="cz-gutter">{time}</time> : (
        <span className="pt-0.5">{author ? <Avatar profile={author} size={32} /> : <span className="hub-av size-8 !bg-surface-2">?</span>}</span>
      )}
      <div className="min-w-0">
        {!compact && (
          <p className="flex items-baseline gap-2">
            <span className="min-w-0 truncate font-semibold">{nameOf(m.authorId)}</span>
            <time dateTime={m.createdAt} className="flex-none text-[12px] text-ink-faint tabular-nums">{time}</time>
          </p>
        )}
        {m.deleted ? <p className="text-ink-faint italic">{c.deleted}</p> : (
          <>
            <Body message={m} />
            <Files files={m.files} />
            {m.refs.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{m.refs.map((r) => <RefCard key={r.id} card={r} />)}</div>}
            <AnimatePresence initial={false}>
              {m.tasks.map((t) => (
                <motion.div key={t.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.3, ease: EASE_OUT }}>
                  <Link href={`/zadania?z=${t.id}`} className="cz-task" data-done={t.status === "done"}>
                    <SquareCheckBig size={14} strokeWidth={2} className="flex-none" />
                    <span className="truncate">{fill(t.status === "done" ? c.taskDone : c.taskOpen, { title: t.title })}</span>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
            <Reactions message={m} on={on} />
          </>
        )}
        {!thread && m.replies && (
          <button type="button" onClick={() => on.onReply(m)} data-fresh={fresh} className="cz-replies">
            <span className="flex -space-x-1.5">
              {m.replies.users.slice(0, 3).map((u) => {
                const p = team.find((x) => x.userId === u);
                return p && <span key={u} className="rounded-full ring-2 ring-[var(--surface)]"><Avatar profile={p} size={18} /></span>;
              })}
            </span>
            <span className="font-semibold">{repliesText(m.replies.count, c.replies)}</span>
            <span className="text-ink-faint tabular-nums">{shortTime(m.replies.lastAt, new Date(now))}</span>
            {fresh && <span className="cz-fresh">{c.fresh}</span>}
          </button>
        )}
        {m.state === "sending" && <span className="sr-only">{c.sending}</span>}
        {m.state === "failed" && (
          <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] text-urgent">
            <span className="font-semibold">{c.failed}</span>
            <button type="button" onClick={() => on.onRetry(m)} className="cz-textbtn">{c.retry}</button>
            <button type="button" onClick={() => on.onDiscard(m)} className="cz-textbtn">{c.discard}</button>
          </p>
        )}
      </div>
      {ready && (
        <div className="cz-bar hub-float">
          {REACTIONS.slice(0, 3).map((emoji) => (
            <button key={emoji} type="button" onClick={() => on.onReact(m, emoji)} aria-label={fill(c.react, { emoji })} className="cz-act cz-emoji">{emoji}</button>
          ))}
          <span aria-hidden className="mx-0.5 h-4 w-px bg-line-strong" />
          {!thread && <button type="button" onClick={() => on.onReply(m)} aria-label={c.reply} title={c.reply} className="cz-act"><MessageSquareReply size={16} strokeWidth={1.75} /></button>}
          <button type="button" onClick={() => on.onTask(m)} aria-label={c.task} title={c.task} className="cz-act"><SquarePlus size={16} strokeWidth={1.75} /></button>
          <button
            type="button" aria-label={c.more} title={c.more} aria-haspopup="dialog" className="cz-act cz-more"
            onClick={(e) => on.onMenu(m, matchMedia("(hover: hover)").matches ? e.currentTarget.getBoundingClientRect() : null)}
          >
            <Ellipsis size={16} strokeWidth={1.75} />
          </button>
        </div>
      )}
    </motion.li>
  );
}

export type MenuState = { message: ChatMessage; anchor: DOMRect | null; thread: boolean };

/** Все действия с сообщением: у кнопки на компьютере, листом снизу на телефоне. */
export function MessageMenu({ state, onClose, on }: { state: MenuState | null; onClose: () => void; on: MessageHandlers }) {
  const { copy, ui } = useChat();
  return (
    <>
      <Modal open={Boolean(state && !state.anchor)} onClose={onClose} title={copy.message.actions} closeLabel={ui.close} width={360}>
        {state && !state.anchor && <MenuItems state={state} on={on} onClose={onClose} />}
      </Modal>
      {state?.anchor && <Popover key={state.message.id} anchor={state.anchor} label={copy.message.actions} onClose={onClose}><MenuItems state={state} on={on} onClose={onClose} /></Popover>}
    </>
  );
}

const MENU_W = 268;
const MENU_H = 300;
function Popover({ anchor, label, onClose, children }: { anchor: DOMRect; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const el = ref.current!;
    const up = innerHeight - anchor.bottom < MENU_H && anchor.top > MENU_H;
    const s = el.style;
    s.setProperty("--x", `${Math.max(12, anchor.right - MENU_W)}px`);
    s.setProperty("--w", `${MENU_W}px`);
    s.setProperty("--top", up ? "auto" : `${Math.min(anchor.bottom + 6, Math.max(12, innerHeight - MENU_H - 12))}px`);
    s.setProperty("--bottom", up ? `${innerHeight - anchor.top + 6}px` : "auto");
    s.setProperty("--from", up ? "6px" : "-6px");
    const onToggle = (e: Event) => (e as ToggleEvent).newState === "closed" && close.current();
    el.addEventListener("toggle", onToggle);
    if (!el.matches(":popover-open")) el.showPopover();
    el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    return () => el.removeEventListener("toggle", onToggle);
  }, [anchor]);
  return <div ref={ref} popover="auto" role="dialog" aria-label={label} className="hub-menu hub-float">{children}</div>;
}

function MenuItems({ state: { message: m, thread }, on, onClose }: { state: MenuState; on: MessageHandlers; onClose: () => void }) {
  const { copy, me } = useChat();
  const c = copy.message;
  const mine = m.authorId === me;
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const item = (icon: ReactNode, text: string, fn: () => void, danger = false) => (
    <li><button type="button" onClick={run(fn)} className={`cz-item ${danger ? "text-urgent" : ""}`}>{icon}{text}</button></li>
  );
  const size = { size: 17, strokeWidth: 1.75, className: "flex-none opacity-70" };
  return (
    <div className="grid gap-1.5">
      <div role="group" aria-label={c.reactions} className="cz-picker">
        {REACTIONS.map((emoji) => (
          <button
            key={emoji} type="button" aria-label={fill(c.react, { emoji })} aria-pressed={m.reactions.some((r) => r.emoji === emoji && r.users.includes(me))}
            onClick={run(() => on.onReact(m, emoji))}
          >
            {emoji}
          </button>
        ))}
      </div>
      <ul>
        {!thread && item(<MessageSquareReply {...size} />, c.reply, () => on.onReply(m))}
        {item(<SquarePlus {...size} />, c.task, () => on.onTask(m))}
        {m.body && item(<Copy {...size} />, c.copy, () => on.onCopy(m, "text"))}
        {item(<Link2 {...size} />, c.link, () => on.onCopy(m, "link"))}
        {mine && m.body && item(<Pencil {...size} />, c.edit, () => on.onEdit(m))}
        {mine && item(<Trash2 {...size} />, c.delete, () => on.onDelete(m), true)}
      </ul>
    </div>
  );
}
