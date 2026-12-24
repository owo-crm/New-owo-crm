"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Building2, EyeOff, Search, SquareCheckBig } from "lucide-react";
import { createChannelAction, taskFromMessageAction, updateChannelAction } from "@/lib/hub/czat/actions";
import { channelName, taskTitle, type ChatChannel, type ChatMessage, type RefKey } from "@/lib/hub/czat/chat";
import { fill } from "@/lib/hub/fill";
import { warsawDay } from "@/lib/hub/poczta/time";
import { Avatar } from "../avatar";
import { DateSelect, Select, plain } from "../dropdown";
import { Modal, useToast } from "../ui";
import { shortName, useChat } from "./context";
import { getJson, useChatLive } from "./live";

/* ───────────── Клиент или задача в сообщение ───────────── */

type Options = { clients: { id: string; name: string }[]; tasks: { id: string; title: string; note: string | null }[] };

export function RefPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (ref: RefKey & { title: string }) => void }) {
  const { copy, ui } = useChat();
  return (
    <Modal open={open} onClose={onClose} title={copy.picker.title} closeLabel={ui.close} width={440}>
      {open && <RefList onPick={onPick} />}
    </Modal>
  );
}

function RefList({ onPick }: { onPick: (ref: RefKey & { title: string }) => void }) {
  const { copy } = useChat();
  const c = copy.picker;
  const [data, setData] = useState<Options | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (matchMedia("(hover: hover)").matches) input.current?.focus();
    getJson<Options>("odnosniki").then(setData).catch(() => setFailed(true));
  }, []);
  const match = (text: string) => plain(text).includes(plain(query.trim()));
  const clients = (data?.clients ?? []).filter((x) => match(x.name));
  const tasks = (data?.tasks ?? []).filter((x) => match(`${x.title} ${x.note ?? ""}`)).slice(0, 40);
  const row = "hub-row flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2 text-left";
  return (
    <div className="grid gap-4">
      <label className="relative block">
        <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
        <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={c.search} aria-label={c.search} className="hub-input !pl-9" />
      </label>
      {!data && <p role="status" className="text-ink-faint">{failed ? copy.failed : c.loading}</p>}
      {data && !clients.length && !tasks.length && <p role="status" className="text-ink-faint">{c.none}</p>}
      {clients.length > 0 && (
        <section>
          <h3 className="hub-sec mb-1">{c.clients}</h3>
          <ul className="-mx-3">
            {clients.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => onPick({ kind: "client", id: x.id, title: x.name })} className={row}>
                  <Building2 size={17} strokeWidth={1.75} className="flex-none text-ink-faint" />
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tasks.length > 0 && (
        <section>
          <h3 className="hub-sec mb-1">{c.tasks}</h3>
          <ul className="-mx-3">
            {tasks.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => onPick({ kind: "task", id: x.id, title: x.title })} className={row}>
                  <SquareCheckBig size={17} strokeWidth={1.75} className="flex-none text-ink-faint" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{x.title}</span>
                    {x.note && <span className="block truncate text-[13px] text-ink-faint">{x.note}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ───────────── Общий канал: новый и настройки ───────────── */

export function ChannelDialog({
  open, channel, onClose, onCreated, onHidden,
}: {
  open: boolean;
  /** Пусто = новый канал. */
  channel?: ChatChannel;
  onClose: () => void;
  onCreated: (id: string) => void;
  onHidden: () => void;
}) {
  const { copy, ui } = useChat();
  return (
    <Modal open={open} onClose={onClose} title={channel ? copy.channel.edit : copy.channel.create} closeLabel={ui.close} width={420}>
      {open && <ChannelForm channel={channel} onClose={onClose} onCreated={onCreated} onHidden={onHidden} />}
    </Modal>
  );
}

function ChannelForm({ channel, onClose, onCreated, onHidden }: Omit<Parameters<typeof ChannelDialog>[0], "open">) {
  const { copy, ui } = useChat();
  const c = copy.channel;
  const { channels, refresh } = useChatLive();
  const toast = useToast();
  const id = useId();
  const [name, setName] = useState(channel?.name ?? "");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const save = () =>
    start(async () => {
      const clean = channelName(name);
      if (!clean) return setError(c.empty);
      if (channels.some((x) => x.kind === "team" && x.id !== channel?.id && x.name.toLowerCase() === clean)) return setError(c.taken);
      if (channel) {
        const result = await updateChannelAction(channel.id, { name: clean });
        if (!result.ok) return setError(ui.failed);
        if (result.data === "taken") return setError(c.taken);
        await refresh();
        return onClose();
      }
      const result = await createChannelAction(clean);
      if (!result.ok) return setError(ui.failed);
      await refresh();
      onCreated(result.data);
    });
  const hide = () =>
    start(async () => {
      if (!channel) return;
      const result = await updateChannelAction(channel.id, { archived: true });
      if (!result.ok) return setError(ui.failed);
      onHidden();
      await refresh();
      toast(fill(c.hidden, { name: channel.name }), () => void updateChannelAction(channel.id, { archived: false }).then(refresh));
    });
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div>
        <label htmlFor={id} className="hub-label">{c.name}</label>
        <input
          id={id} value={name} maxLength={40} autoFocus autoComplete="off" aria-invalid={Boolean(error)} aria-describedby={`${id}-h`} className="hub-input"
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <p id={`${id}-h`} role={error ? "alert" : undefined} className={error ? "hub-error" : "hub-hint"}>{error || c.hint}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        {channel ? (
          <button type="button" onClick={hide} disabled={busy} className="hub-btn hub-btn-ghost -ml-3.5"><EyeOff size={16} strokeWidth={1.75} /> {c.hide}</button>
        ) : <span />}
        <button type="submit" disabled={busy} className="hub-btn hub-btn-pri">{channel ? ui.save : c.submit}</button>
      </div>
    </form>
  );
}

/* ───────────── Задача из сообщения ───────────── */

export function TaskDialog({
  message, clientId, onClose, onDone,
}: {
  message: ChatMessage | null; clientId: string | null; onClose: () => void; onDone: (message: ChatMessage) => void;
}) {
  const { copy, ui } = useChat();
  return (
    <Modal open={Boolean(message)} onClose={onClose} title={copy.task.title} closeLabel={ui.close} width={440}>
      {message && <TaskForm key={message.id} message={message} clientId={clientId} onDone={onDone} />}
    </Modal>
  );
}

function TaskForm({ message, clientId, onDone }: { message: ChatMessage; clientId: string | null; onDone: (message: ChatMessage) => void }) {
  const { copy, ui, team, clients, me, now, people } = useChat();
  const c = copy.task;
  const id = useId();
  const toast = useToast();
  const [title, setTitle] = useState(() => taskTitle(message.body, people));
  const [person, setPerson] = useState(me);
  const [due, setDue] = useState<string | null>(null);
  const [client, setClient] = useState(clients.some((x) => x.id === clientId) ? clientId! : "");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await taskFromMessageAction(message.id, { title, assigneeId: person || null, dueOn: due, clientId: client || null });
          if (!result.ok) return setError(ui.failed);
          toast(c.created);
          onDone(result.data);
        });
      }}
    >
      <div>
        <label htmlFor={id} className="hub-label">{c.name}</label>
        <input id={id} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} autoComplete="off" className="hub-input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="hub-label">{c.person}</span>
          <Select
            label={c.person} value={person} onChange={setPerson}
            options={[...team.map((p) => ({ id: p.userId, label: shortName(p), icon: <Avatar profile={p} size={22} /> })), { id: "", label: c.nobody }]}
          />
        </div>
        <div>
          <span className="hub-label">{c.due}</span>
          <DateSelect label={c.due} value={due} onChange={setDue} today={warsawDay(new Date(now))} copy={ui.date} />
        </div>
      </div>
      <div>
        <span className="hub-label">{c.client}</span>
        <Select
          label={c.client} value={client} onChange={setClient} search={c.findClient}
          options={[{ id: "", label: c.internal }, ...clients.map((x) => ({ id: x.id, label: x.name }))]}
        />
      </div>
      {error && <p role="alert" className="hub-error mt-0">{error}</p>}
      <button type="submit" disabled={busy} className="hub-btn hub-btn-pri justify-self-end">{c.submit}</button>
    </form>
  );
}
