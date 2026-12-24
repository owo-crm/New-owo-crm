"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Clock, Hand, LayoutTemplate, MailOpen, Maximize2, PanelRight, Paperclip, Reply, Send, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { cancelScheduledAction, markReadAction, updateThreadAction } from "@/lib/hub/poczta/actions";
import { messageTime } from "@/lib/hub/poczta/time";
import { formatRecipients, replySubject, type MailBox, type MailMessage, type Thread } from "@/lib/hub/poczta/types";
import { EASE_OUT, Modal, useToast } from "../ui";
import { Avatar, hueOf } from "../avatar";
import { ClientPanel, type PanelData } from "./client-panel";
import { useSentToast } from "./compose";
import { BoxAvatar, fill, personName, shortAddress, useMail } from "./context";
import { useDraft, type DraftSeed } from "./draft";
import { Attachments, FileChip, LetterEditor, RecipientFields, SaveNote, SchedulePicker, TemplatePicker } from "./editor";
import { whenText } from "./list";
import { RichText } from "./rich-text";

/** Входящее: обычный текст, адреса сайтов становятся ссылками. */
function PlainBody({ text }: { text: string }) {
  return (
    <div className="hub-letter whitespace-pre-line">
      {text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).map((part, i) =>
        i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part,
      )}
    </div>
  );
}

function Message({ message, index, last, system }: { message: MailMessage; index: number; last: boolean; system: boolean }) {
  const { copy, now, boxes, team, ui } = useMail();
  const toast = useToast();
  const [busy, start] = useTransition();
  const inbound = message.direction === "in";
  const name = message.fromName || message.fromEmail;
  // Написал кто-то из партнёров: его фото вместо букв.
  const mate = inbound ? team.find((p) => p.email === message.fromEmail) : undefined;
  const box = boxes.find((b) => b.address === message.fromEmail);
  const to = message.recipients.map((r) => r.name || shortAddress(r.email)).join(", ");
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(index, 4) * 0.04 }}
      className={`rounded-[16px] px-4 py-3.5 ${inbound ? "bg-[var(--glass-3)] shadow-[inset_0_0_0_1px_var(--line)]" : "bg-surface-2"}`}
    >
      <div className="flex items-center gap-2.5">
        {mate ? (
          <Avatar profile={mate} size={26} />
        ) : inbound ? (
          <span aria-hidden className="hub-av" style={{ "--h": hueOf(message.fromEmail), width: 26, height: 26, fontSize: 10.5 } as React.CSSProperties}>
            {name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
          </span>
        ) : (
          <BoxAvatar box={box} size={26} />
        )}
        <span className="min-w-0 flex-1 truncate">
          {system ? (
            // Рапорт или уведомление: важнее, кому ушло, чем от кого.
            <>
              <span className="font-semibold">{message.recipients.map((r) => r.email).join(", ")}</span>
              <span className="text-ink-faint"> {copy.row.from} {message.fromEmail}</span>
            </>
          ) : (
            <>
              <span className="font-semibold">{name}</span>
              <span className="text-ink-faint" title={formatRecipients(message.recipients)}> {copy.row.to} {to}</span>
            </>
          )}
        </span>
        {message.sentAt && (
          <time dateTime={message.sentAt} className="flex-none text-[12.5px] text-ink-faint tabular-nums">{messageTime(message.sentAt, new Date(now))}</time>
        )}
      </div>
      <div className={`mt-2.5 ${last ? "" : "text-ink-soft"}`}>
        {/* bodyHtml очищен sanitizeHtml перед записью в базу. */}
        {message.bodyHtml ? <div className="hub-letter" dangerouslySetInnerHTML={{ __html: message.bodyHtml }} />
          : message.bodyText ? <PlainBody text={message.bodyText} />
          : <p className="text-ink-faint">{copy.thread.noText}</p>}
      </div>
      {message.files.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">{message.files.map((f) => <FileChip key={f.id} file={f} />)}</div>
      )}
      {message.status === "scheduled" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="hub-chip" data-tone="accent"><Clock size={13} strokeWidth={2} /> {fill(copy.thread.scheduledFor, { when: whenText(message.scheduledAt!, now) })}</span>
          <button
            type="button" disabled={busy} className="hub-btn hub-btn-ghost" title={ui.cancel}
            onClick={() => start(async () => {
              const result = await cancelScheduledAction(message.id);
              toast(result.ok ? copy.thread.canceled : result.error);
            })}
          >
            {copy.thread.cancelSchedule}
          </button>
        </div>
      )}
    </motion.li>
  );
}

/** Черновик ветки: сохранённый или чистый ответ последнему, кто писал. */
function seedFor(thread: Thread, boxes: MailBox[], saved?: MailMessage): DraftSeed {
  if (saved) {
    return {
      id: saved.id, threadId: thread.id, boxId: boxes.find((b) => b.address === saved.fromEmail)?.id ?? thread.boxId, clientId: thread.clientId,
      to: formatRecipients(saved.recipients), subject: saved.subject, html: saved.bodyHtml, track: saved.track, files: saved.files,
    };
  }
  const done = thread.messages.filter((m) => m.sentAt || m.status === "scheduled");
  const inbound = done.filter((m) => m.direction === "in").at(-1);
  return {
    threadId: thread.id, boxId: thread.boxId, clientId: thread.clientId,
    to: inbound ? formatRecipients([{ name: inbound.fromName, email: inbound.fromEmail }]) : formatRecipients(done.at(-1)?.recipients ?? []),
    subject: thread.subject ? replySubject(thread.subject) : "", html: "", track: true, files: [],
  };
}

function Composer({ thread, saved, fresh }: { thread: Thread; saved?: MailMessage; fresh: boolean }) {
  const { copy, boxes } = useMail();
  const c = copy.editor;
  const router = useRouter();
  const toast = useToast();
  const sentToast = useSentToast();
  const draft = useDraft(seedFor(thread, boxes, saved));
  const [full, setFull] = useState(false);
  const [active, setActive] = useState(Boolean(saved));
  const [picker, setPicker] = useState<"template" | "time" | null>(null);
  const attach = useRef<HTMLInputElement>(null);
  const busy = draft.sending || draft.uploading;
  // Отложенное письмо не ушло само: причина видна в черновике, пока он тот же самый.
  const failed = saved?.sendError && saved.id === draft.draft.id
    ? saved.sendError === "rejected" && draft.box?.provider === "group" ? copy.errors.groupRejected : copy.errors.send[saved.sendError]
    : "";

  const clear = () => {
    setFull(false);
    setActive(false);
    if (fresh) return router.push("/poczta?f=szkice");
    draft.reset(seedFor(thread, boxes));
  };
  const send = async (at: string | null) => {
    const outcome = await draft.send(at);
    if (!outcome) return;
    sentToast(draft, outcome, at);
    setFull(false);
    setActive(false);
    draft.reset(seedFor(thread, boxes));
  };
  const discard = async () => {
    await draft.discard();
    toast(c.discarded);
    clear();
  };

  if (!active && !fresh) {
    return (
      <button
        type="button" onClick={() => setActive(true)}
        className="flex h-12 w-full cursor-text items-center gap-2.5 rounded-[16px] border border-line-strong bg-[var(--glass-2)] px-4 text-left text-ink-faint transition-colors hover:text-ink-soft"
      >
        <Reply size={16} strokeWidth={1.75} /> {fill(c.replyAs, { box: draft.box?.address ?? "" })}
      </button>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} className="grid gap-2.5">
      {fresh && <RecipientFields draft={draft} reply={false} />}
      {!full && (
        <RichText
          compact={!fresh} html={draft.draft.html} revision={draft.revision} onChange={(html) => draft.patch({ html })} values={draft.values}
          upload={draft.upload} onAttach={() => attach.current?.click()} uploading={draft.uploading} label={c.body} autoFocus={!saved && !fresh}
          placeholder={fresh ? c.placeholder : fill(c.replyAs, { box: draft.box?.address ?? "" })}
        />
      )}
      <input
        ref={attach} type="file" multiple hidden
        onChange={(e) => {
          void draft.upload([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <Attachments draft={draft} />
      {!full && (draft.error || failed) && <p role="alert" className="hub-error mt-0">{draft.error || failed}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setPicker("template")} className="hub-btn">
          <LayoutTemplate size={16} strokeWidth={1.75} /> {c.template}
        </button>
        <button type="button" onClick={() => attach.current?.click()} aria-label={c.attach} title={c.attach} className="hub-btn hub-btn-ghost hub-btn-icon">
          <Paperclip size={16} strokeWidth={1.75} />
        </button>
        <button type="button" onClick={() => setFull(true)} aria-label={c.openEditor} title={c.openEditor} className="hub-btn hub-btn-ghost hub-btn-icon">
          <Maximize2 size={16} strokeWidth={1.75} />
        </button>
        <button type="button" onClick={discard} disabled={busy} aria-label={c.discard} title={c.discard} className="hub-btn hub-btn-ghost hub-btn-icon">
          <Trash2 size={16} strokeWidth={1.75} />
        </button>
        <span className="min-w-0 flex-1 truncate max-sm:hidden"><SaveNote draft={draft} /></span>
        <span className="ml-auto flex gap-1.5">
          <button type="button" disabled={busy} onClick={() => setPicker("time")} aria-label={c.later} title={c.later} className="hub-btn hub-btn-icon">
            <Clock size={16} strokeWidth={1.75} />
          </button>
          <button type="button" disabled={busy} onClick={() => send(null)} className="hub-btn hub-btn-pri">
            <Send size={16} strokeWidth={1.75} /> {draft.sending ? c.sending : c.send}
          </button>
        </span>
      </div>
      <LetterEditor open={full} onClose={() => setFull(false)} draft={draft} reply={!fresh} onSend={send} onDiscard={discard} />
      <TemplatePicker
        open={picker === "template"} onClose={() => setPicker(null)} warn={!draft.empty} values={draft.values}
        onPick={(x) => {
          draft.applyTemplate(x, !fresh);
          setPicker(null);
          setFull(true);
        }}
      />
      <SchedulePicker open={picker === "time"} onClose={() => setPicker(null)} busy={busy} onPick={(at) => (setPicker(null), void send(at))} />
    </motion.div>
  );
}

export function ThreadView({ thread, backHref, unread, panel }: { thread: Thread; backHref: string; unread: boolean; panel: PanelData }) {
  const { copy, boxes, team, me, clients } = useMail();
  const c = copy.thread;
  const toast = useToast();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [details, setDetails] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const saved = thread.messages.find((m) => m.status === "draft");
  const shown = thread.messages.filter((m) => m.status !== "draft");
  const box = boxes.find((b) => b.id === thread.boxId);
  const assignee = team.find((p) => p.userId === thread.assigneeId);
  const client = clients.find((x) => x.id === thread.clientId);
  const lastId = shown.at(-1)?.id;

  // Отменили отложенную отправку: письмо снова черновик, поле ответа собирается заново уже с ним.
  const scheduled = shown.filter((m) => m.status === "scheduled").map((m) => m.id).join();
  const [seenScheduled, setSeenScheduled] = useState(scheduled);
  const [composerKey, setComposerKey] = useState(0);
  if (scheduled !== seenScheduled) {
    setSeenScheduled(scheduled);
    if (saved && seenScheduled.includes(saved.id)) setComposerKey((k) => k + 1);
  }

  // Открыли ветку: она прочитана. Новое письмо в открытой ветке тоже.
  const marked = useRef("");
  useEffect(() => {
    if (!unread || marked.current === lastId) return;
    marked.current = lastId ?? "";
    void markReadAction(thread.id, true);
  }, [unread, lastId, thread.id]);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  const setClosed = (closed: boolean) =>
    start(async () => {
      const result = await updateThreadAction(thread.id, { closed });
      if (result.ok) toast(closed ? c.closed : c.reopened, () => void updateThreadAction(thread.id, { closed: !closed }));
    });

  return (
    <article aria-labelledby="thread-title" className="flex min-h-0 min-w-0 flex-col">
      <header className="flex flex-none items-start gap-2 max-lg:flex-wrap border-b border-line px-4 py-3.5 lg:px-5">
        <Link href={backHref} aria-label={c.back} className="hub-btn hub-btn-ghost hub-btn-icon -ml-2 lg:hidden">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 flex-1 max-lg:order-last max-lg:basis-full">
          <h1 id="thread-title" className="hub-h text-[18px] leading-snug text-balance">{thread.subject || copy.row.noSubject}</h1>
          <p className="mt-0.5 truncate text-ink-faint">
            {[client?.name, shown.length > 0 && (shown.length === 1 ? c.one : fill(c.many, { n: shown.length })), box && (box.kind === "system" ? c.system : fill(c.box, { box: shortAddress(box.address) }))]
              .filter(Boolean).join(", ")}
          </p>
          {box?.kind === "shared" && shown.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {assignee && <span className="hub-chip" data-tone="accent">{fill(c.takenBy, { name: personName(assignee) })}</span>}
              {(!assignee || assignee.userId === me.userId) && (
                <button
                  type="button" disabled={busy} className="hub-btn" style={{ height: 30 }}
                  onClick={() => start(async () => void (await updateThreadAction(thread.id, { assigneeId: assignee ? null : me.userId })))}
                >
                  {!assignee && <Hand size={15} strokeWidth={1.75} />} {assignee ? c.release : c.take}
                </button>
              )}
            </div>
          )}
        </div>
        {shown.length > 0 && (
          <div className="ml-auto flex flex-none gap-0.5">
            {(thread.waiting || thread.closed) && (
              <button
                type="button" disabled={busy} onClick={() => setClosed(!thread.closed)} aria-pressed={thread.closed}
                aria-label={thread.closed ? c.reopen : c.close} title={thread.closed ? c.reopen : c.close}
                className={`hub-btn hub-btn-ghost hub-btn-icon ${thread.closed ? "text-ok" : ""}`}
              >
                <Check size={18} strokeWidth={2} />
              </button>
            )}
            {shown.at(-1)?.direction === "in" && (
              <button
                type="button" disabled={busy} aria-label={c.unread} title={c.unread} className="hub-btn hub-btn-ghost hub-btn-icon"
                onClick={() => start(async () => {
                  marked.current = lastId ?? "";
                  await markReadAction(thread.id, false);
                  toast(c.markedUnread);
                  router.push(backHref);
                })}
              >
                <MailOpen size={17} strokeWidth={1.75} />
              </button>
            )}
            <button type="button" onClick={() => setDetails(true)} aria-label={c.details} title={c.details} className="hub-btn hub-btn-ghost hub-btn-icon xl:hidden">
              <PanelRight size={17} strokeWidth={1.75} />
            </button>
          </div>
        )}
      </header>
      {shown.length > 0 && (
        <div ref={scroller} className="hub-scroll min-h-0 flex-1 overflow-y-auto p-4 lg:p-5">
          <ul className="grid gap-3">
            {shown.map((m, i) => <Message key={m.id} message={m} index={i} last={i === shown.length - 1} system={box?.kind === "system"} />)}
          </ul>
        </div>
      )}
      {box?.kind !== "system" && <div className={`p-4 lg:px-5 ${shown.length ? "flex-none border-t border-line" : "hub-scroll min-h-0 flex-1 overflow-y-auto"}`}>
        <Composer key={composerKey} thread={thread} saved={saved} fresh={shown.length === 0} />
      </div>}
      <Modal open={details} onClose={() => setDetails(false)} title={c.details} closeLabel={copy.thread.back} side width={380}>
        <ClientPanel thread={thread} data={panel} />
      </Modal>
    </article>
  );
}
