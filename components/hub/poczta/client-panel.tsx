"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChartColumn, Check, FolderOpen, Globe, LayoutDashboard, Link2, Megaphone, Pencil, PenTool, Search, Server, SquarePlus, type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createTaskAction, setTaskStatusAction, updateThreadAction } from "@/lib/hub/poczta/actions";
import type { ClientCard } from "@/lib/hub/poczta/repository";
import { messageTime, warsawDay } from "@/lib/hub/poczta/time";
import type { Thread } from "@/lib/hub/poczta/types";
import { dueTag, type HubTask, type TaskStatus } from "@/lib/hub/tasks";
import { Avatar, hueOf } from "../avatar";
import { DateSelect, Select } from "../dropdown";
import { EASE_OUT, Modal, useToast } from "../ui";
import { fill, personName, useMail } from "./context";

export type PanelData = { client: ClientCard | null; tasks: Pick<HubTask, "id" | "title" | "status" | "dueOn">[] };

const LINK_ICONS: Record<string, LucideIcon> = {
  site: Globe, crm: LayoutDashboard, meta_ads: Megaphone, google_ads: Megaphone, analytics: ChartColumn,
  search_console: Search, drive: FolderOpen, figma: PenTool, hosting: Server, other: Link2,
};

function ClientPicker({ thread, open, onClose }: { thread: Thread; open: boolean; onClose: () => void }) {
  const { copy, clients, ui } = useMail();
  const toast = useToast();
  const [busy, start] = useTransition();
  const pick = (clientId: string | null) =>
    start(async () => {
      const result = await updateThreadAction(thread.id, { clientId });
      if (result.ok) toast(copy.client.assigned, () => void updateThreadAction(thread.id, { clientId: thread.clientId }));
      onClose();
    });
  const row = "hub-row flex w-full cursor-pointer items-center gap-3 rounded-[13px] px-3 py-2.5 text-left";
  return (
    <Modal open={open} onClose={onClose} title={copy.client.assign} closeLabel={ui.close} width={400}>
      <ul className="-m-2">
        {clients.map((c) => (
          <li key={c.id}>
            <button type="button" disabled={busy} onClick={() => pick(c.id)} className={row}>
              <ClientMark name={c.name} size={30} />
              <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
              {c.id === thread.clientId && <Check size={16} strokeWidth={2} className="text-ok" />}
            </button>
          </li>
        ))}
        {thread.clientId && (
          <li><button type="button" disabled={busy} onClick={() => pick(null)} className={`${row} text-ink-soft`}>{copy.client.none}</button></li>
        )}
      </ul>
    </Modal>
  );
}

function ClientMark({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden className="hub-av" style={{ "--h": hueOf(name), width: size, height: size, borderRadius: size * 0.3, fontSize: size * 0.4 } as React.CSSProperties}>
      {name[0]?.toUpperCase()}
    </span>
  );
}

/** Что стало с последним нашим письмом. */
export function Tracking({ thread }: { thread: Thread }) {
  const { copy, now } = useMail();
  const t = copy.track;
  const index = thread.messages.findLastIndex((m) => m.direction === "out" && m.sentAt);
  const message = thread.messages[index];
  if (!message) return null;
  const reply = thread.messages.slice(index + 1).find((m) => m.direction === "in");
  let opened = 0;
  const steps = message.events.map((e) => ({
    at: e.at, approx: e.approx, bad: e.type === "bounced",
    text: e.type === "opened" ? (opened++ ? t.reopened : t.opened) : e.type === "clicked" || e.type === "bounced" ? `${t[e.type]}${e.detail && `: ${e.detail}`}` : t[e.type],
  }));
  if (reply) steps.push({ at: reply.sentAt!, approx: false, bad: false, text: t.replied });
  if (!steps.length) return null;
  const at = new Date(now);
  return (
    <section>
      <h3 className="hub-sec mb-2">{fill(t.title, { when: messageTime(message.sentAt!, at) })}</h3>
      <ol className="relative grid gap-2.5 before:absolute before:top-2 before:bottom-2 before:left-[3.5px] before:w-px before:bg-line-strong">
        {steps.map((s, i) => (
          <motion.li
            key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.08 + i * 0.04 }}
            className="relative flex items-baseline gap-2.5"
          >
            <span aria-hidden className={`relative top-[-1px] size-2 flex-none self-center rounded-full ${s.bad ? "bg-urgent" : "bg-ok"}`} />
            <span className="min-w-0 flex-1 break-words">{s.text}</span>
            {!s.approx && <time dateTime={s.at} className="flex-none text-[12.5px] text-ink-faint tabular-nums">{messageTime(s.at, at)}</time>}
          </motion.li>
        ))}
      </ol>
      {opened > 0 && <p className="hub-hint">{t.hint}</p>}
    </section>
  );
}

function NewTask({ thread, open, onClose }: { thread: Thread; open: boolean; onClose: () => void }) {
  const { copy, team, me, ui, now } = useMail();
  const c = copy.tasks;
  const [assignee, setAssignee] = useState(me.userId);
  const [due, setDue] = useState<string | null>(null);
  const id = useId();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={c.title} closeLabel={ui.close} width={440}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          start(async () => {
            const result = await createTaskAction({
              title: String(form.get("title")), clientId: thread.clientId, assigneeId: assignee || null, dueOn: due, sourceThreadId: thread.id,
            });
            if (!result.ok) return setError(result.error);
            setError("");
            toast(c.created);
            onClose();
          });
        }}
      >
        <div>
          <label htmlFor={`${id}-t`} className="hub-label">{c.name}</label>
          <input id={`${id}-t`} name="title" required maxLength={200} defaultValue={thread.subject.replace(/^re:\s*/i, "")} className="hub-input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="hub-label">{c.assignee}</span>
            <Select
              label={c.assignee} value={assignee} onChange={setAssignee}
              options={[...team.map((p) => ({ id: p.userId, label: personName(p), icon: <Avatar profile={p} size={22} /> })), { id: "", label: c.nobody }]}
            />
          </div>
          <div>
            <span className="hub-label">{c.due}</span>
            <DateSelect label={c.due} value={due} onChange={setDue} today={warsawDay(new Date(now))} copy={ui.date} />
          </div>
        </div>
        {error && <p role="alert" className="hub-error mt-0">{error}</p>}
        <button type="submit" disabled={busy} className="hub-btn hub-btn-pri justify-self-end">{c.submit}</button>
      </form>
    </Modal>
  );
}

/** Правая колонка: клиент, его ссылки, судьба письма, открытые задачи. */
export function ClientPanel({ thread, data }: { thread: Thread; data: PanelData }) {
  const { copy, team, now } = useMail();
  const toast = useToast();
  const [modal, setModal] = useState<"client" | "task" | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const { client } = data;
  const owner = team.find((p) => p.userId === client?.ownerId);
  const tasks = data.tasks.filter((x) => !hidden.includes(x.id));
  const today = warsawDay(new Date(now));
  const complete = async (id: string, status: TaskStatus) => {
    setHidden((h) => [...h, id]);
    const back = () => setHidden((h) => h.filter((x) => x !== id));
    const result = await setTaskStatusAction(id, "done").catch(() => ({ ok: false }) as const);
    if (!result.ok) {
      back();
      return toast(copy.errors.failed);
    }
    toast(copy.tasks.done, async () => {
      await setTaskStatusAction(id, status);
      back();
    });
  };
  return (
    <div className="grid content-start gap-5">
      {client ? (
        <div className="flex items-center gap-3">
          <ClientMark name={client.name} />
          <div className="min-w-0 flex-1">
            <Link href={`/klienci/${client.id}`} className="block truncate font-semibold hover:underline">{client.name}</Link>
            <p className="truncate text-[13px] text-ink-faint">{owner ? fill(copy.client.owner, { name: personName(owner) }) : client.about}</p>
          </div>
          <button type="button" onClick={() => setModal("client")} aria-label={copy.client.change} title={copy.client.change} className="hub-btn hub-btn-ghost hub-btn-icon">
            <Pencil size={15} strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <div className="grid gap-2.5">
          <p className="text-ink-soft">{copy.client.none}</p>
          <button type="button" onClick={() => setModal("client")} className="hub-btn">{copy.client.assign}</button>
        </div>
      )}
      {client && client.links.length > 0 && (
        <ul aria-label={copy.client.links} className="flex flex-wrap gap-1.5">
          {client.links.map((l) => {
            const Icon = LINK_ICONS[l.kind] ?? Link2;
            const label = l.label || copy.client.kinds[l.kind as keyof typeof copy.client.kinds] || l.url;
            return (
              <li key={l.kind + l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="hub-btn hub-btn-icon">
                  <Icon size={16} strokeWidth={1.75} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={() => setModal("task")} className="hub-btn">
        <SquarePlus size={16} strokeWidth={1.75} /> {copy.tasks.create}
      </button>
      <Tracking thread={thread} />
      {client && (
        <section>
          <h3 className="hub-sec mb-1">{copy.tasks.open}</h3>
          {tasks.length === 0 && <p className="text-ink-faint">{copy.tasks.none}</p>}
          <ul>
            <AnimatePresence initial={false}>
              {tasks.map((x) => {
                const due = dueTag(x.dueOn, today);
                return (
                  <motion.li
                    key={x.id} layout exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="flex items-start gap-3 overflow-hidden border-b border-line py-2.5 last:border-0"
                  >
                    <button
                      type="button" role="checkbox" aria-checked={false} aria-label={fill(copy.tasks.complete, { name: x.title })}
                      onClick={() => complete(x.id, x.status)} className="hub-check mt-px"
                    >
                      <Check aria-hidden />
                    </button>
                    <Link href={`/zadania?z=${x.id}`} className="min-w-0 flex-1 break-words hover:underline">{x.title}</Link>
                    {due && x.dueOn && (
                      <span className={`flex-none text-[12.5px] tabular-nums ${due.kind === "overdue" ? "text-urgent" : "text-ink-faint"}`}>
                        {new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(x.dueOn))}
                      </span>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </section>
      )}
      <ClientPicker thread={thread} open={modal === "client"} onClose={() => setModal(null)} />
      <NewTask thread={thread} open={modal === "task"} onClose={() => setModal(null)} />
    </div>
  );
}
