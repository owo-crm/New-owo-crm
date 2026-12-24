"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { deleteMessageAction, editMessageAction, openDirectAction, reactAction, sendMessageAction } from "@/lib/hub/czat/actions";
import {
  decodeMentions, toggleReaction, upsert, type ChatChannel, type ChatFile, type ChatHit, type ChatMessage, type ChatPage,
} from "@/lib/hub/czat/chat";
import { fill } from "@/lib/hub/fill";
import { EASE_OUT, useToast } from "../ui";
import { Composer, type ComposerHandle } from "./composer";
import { ChatDataProvider, mentionables, useChat, useNames, type ChatData } from "./context";
import { Conversation, NoConversation } from "./conversation";
import { ChannelDialog, TaskDialog } from "./dialogs";
import { setDraft } from "./draft";
import { getJson, useChatLive } from "./live";
import { MessageMenu, type MenuState, type MessageHandlers } from "./message";
import { ClientSide, ThreadPanel } from "./side";
import { Sidebar } from "./sidebar";

export type ChatInitial = { channelId: string | null; page: ChatPage | null; thread: ChatMessage[] | null; mark: string | null };

export function ChatApp({ initial, ...data }: Omit<ChatData, "people"> & { initial: ChatInitial }) {
  const [now, setNow] = useState(data.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const people = useMemo(() => mentionables(data.team, data.copy.everyone), [data.team, data.copy.everyone]);
  return (
    <ChatDataProvider value={{ ...data, now, people }}>
      <Chat initial={initial} />
    </ChatDataProvider>
  );
}

type Params = { k?: string | null; w?: string | null; m?: string | null };
/** Адрес хранит открытое: k канал, w ветка, m сообщение, к которому перейти. «Назад» на телефоне закрывает по одному. */
function go(next: Params, replace = false) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) if (value) q.set(key, value);
  const url = q.size ? `/czat?${q}` : "/czat";
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
}
const wide = () => matchMedia("(min-width: 1024px)").matches;

/** Высота экрана без клавиатуры телефона: поле ввода остаётся над ней. */
function useViewport() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const style = document.documentElement.style;
    const measure = () => {
      style.setProperty("--cz-h", `${view.height}px`);
      style.setProperty("--cz-top", `${view.offsetTop}px`);
    };
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
      style.removeProperty("--cz-h");
      style.removeProperty("--cz-top");
    };
  }, []);
}

/** Кто печатает: сигнал живёт пять секунд или до сообщения этого человека. */
function useTyping() {
  const [typing, setTyping] = useState<{ channel: string; user: string; until: number }[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);
  const started = useCallback((channel: string, user: string) => {
    const until = Date.now() + 5_000;
    setTyping((all) => [...all.filter((t) => t.channel !== channel || t.user !== user), { channel, user, until }]);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setTyping((all) => all.filter((t) => t.until > Date.now()));
    }, 5_050);
    timers.current.add(timer);
  }, []);
  const stopped = useCallback((channel: string, user: string | null) => setTyping((all) => all.filter((t) => t.channel !== channel || t.user !== user)), []);
  return { typing, started, stopped };
}

function Chat({ initial }: { initial: ChatInitial }) {
  const { copy, me, people } = useChat();
  const { nameOf, titleOf } = useNames();
  const { channels, read, refresh, subscribe } = useChatLive();
  const toast = useToast();
  const params = useSearchParams();
  const asked = params.get("k");
  const channelId = asked ?? initial.channelId;
  const threadId = params.get("w");
  const target = params.get("m");
  const channel = channels.find((c) => c.id === channelId);
  useViewport();

  const [pages, setPages] = useState<Record<string, ChatPage | undefined>>(
    initial.channelId && initial.page ? { [initial.channelId]: initial.page } : {},
  );
  const [threads, setThreads] = useState<Record<string, ChatMessage[] | null | undefined>>(
    initial.thread?.[0] ? { [initial.thread[0].id]: initial.thread } : {},
  );
  // Докуда прочитано при открытии канала: line для черты «Nowe», replies для ответов в ветках.
  const [marks, setMarks] = useState<Record<string, { line: string | null; replies: string | null }>>(
    initial.channelId ? { [initial.channelId]: { line: initial.mark, replies: initial.mark ?? channel?.readAt ?? null } } : {},
  );
  const [seenThreads, setSeenThreads] = useState<Record<string, string>>({});
  const [bottom, setBottom] = useState(true);
  const [info, setInfo] = useState<boolean | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [task, setTask] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [dialog, setDialog] = useState<null | "new" | "edit">(null);
  const { typing, started, stopped } = useTyping();
  const main = useRef<ComposerHandle>(null);
  const side = useRef<ComposerHandle>(null);
  const page = channelId ? pages[channelId] : undefined;
  const thread = threadId ? threads[threadId] : undefined;

  // ───────────── Данные ─────────────
  const apply = useCallback((m: ChatMessage) => {
    if (m.parentId) {
      const root = m.parentId;
      setThreads((all) => {
        const list = all[root];
        return list ? { ...all, [root]: [list[0], ...upsert(list.slice(1), m)] } : all;
      });
      return;
    }
    setThreads((all) => {
      const list = all[m.id];
      return list ? { ...all, [m.id]: [m, ...list.slice(1)] } : all;
    });
    setPages((all) => {
      const p = all[m.channelId];
      if (!p) return all;
      // Смотрим старое место канала: новое сообщение появится, когда человек вернётся вниз.
      if (p.after && !p.items.some((x) => x.id === m.id)) return all;
      return { ...all, [m.channelId]: { ...p, items: upsert(p.items, m) } };
    });
  }, []);
  const fetchMessage = useCallback(async (id: string) => {
    const get = () => getJson<ChatMessage>(`wiadomosc?id=${id}`);
    // Сигнал приходит один раз: если запрос сорвался, пробуем ещё раз.
    const m = await get()
      .catch(() => new Promise((next) => setTimeout(next, 1_500)).then(get))
      .catch(() => null);
    if (m) apply(m);
    return m;
  }, [apply]);
  const latest = useCallback(
    (id: string) =>
      getJson<ChatPage>(`wiadomosci?id=${id}`)
        .then((fresh) => {
          if (!fresh) return;
          setPages((all) => {
            // Неотправленное не пропадает, когда лента перечитывается.
            const unsent = all[id]?.items.filter((m) => m.state && !fresh.items.some((x) => x.id === m.id)) ?? [];
            return { ...all, [id]: { ...fresh, items: unsent.reduce(upsert, fresh.items) } };
          });
        })
        .catch(() => {}),
    [],
  );
  const loadThread = useCallback(
    (id: string) =>
      getJson<ChatMessage[]>(`watek?id=${id}`)
        .then((list) => setThreads((all) => ({ ...all, [id]: list })))
        .catch(() => {}),
    [],
  );

  const exists = Boolean(channel);
  const missing = Boolean(page && target && !page.items.some((m) => m.id === target));
  const lookedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!channelId || !exists) return;
    if (missing && lookedFor.current !== target) {
      lookedFor.current = target;
      void getJson<ChatPage>(`wiadomosci?id=${channelId}&wokol=${target}`)
        .then((p) => p?.items.some((m) => m.id === target) && setPages((all) => ({ ...all, [channelId]: p })))
        .catch(() => {});
    } else if (!page) void latest(channelId);
  }, [channelId, exists, page, target, missing, latest]);
  useEffect(() => {
    if (threadId && thread === undefined) void loadThread(threadId);
  }, [threadId, thread, loadThread]);

  const loading = useRef(false);
  const more = async (dir: "przed" | "po") => {
    if (!channelId || !page || loading.current) return;
    const edge = dir === "przed" ? page.items[0] : page.items.at(-1);
    if (!edge) return;
    loading.current = true;
    const p = await getJson<ChatPage>(`wiadomosci?id=${channelId}&${dir}=${edge.id}`).catch(() => null);
    loading.current = false;
    if (!p) return;
    setPages((all) => {
      const old = all[channelId];
      if (!old) return all;
      const known = new Set(old.items.map((m) => m.id));
      const add = p.items.filter((m) => !known.has(m.id));
      return {
        ...all,
        [channelId]: dir === "przed" ? { ...old, items: [...add, ...old.items], before: p.before } : { ...old, items: [...old.items, ...add], after: p.after },
      };
    });
  };

  // ───────────── События других людей и вкладок ─────────────
  const state = useRef({ channelId, threadId, history: false });
  useEffect(() => {
    state.current = { channelId, threadId, history: Boolean(page?.after) };
  });
  useEffect(
    () =>
      subscribe((e) => {
        if (e.kind === "typing") return e.user === me ? undefined : started(e.channel, e.user);
        if (e.kind === "message") {
          void fetchMessage(e.message).then((m) => m && stopped(e.channel, m.authorId));
          if (e.parent) void fetchMessage(e.parent);
          return;
        }
        if (e.kind !== "resync") return;
        // Связь была потеряна: остальные каналы перечитаются, когда их откроют.
        const now = state.current;
        setPages((all) => Object.fromEntries(Object.entries(all).filter(([id, p]) => id === now.channelId || p?.items.some((m) => m.state))));
        setThreads((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id === now.threadId)));
        if (now.channelId && !now.history) void latest(now.channelId);
        if (now.threadId) void loadThread(now.threadId);
      }),
    [subscribe, me, started, stopped, fetchMessage, latest, loadThread],
  );

  // Прочитано = лента открыта, вкладка на экране и видно последнее сообщение.
  const unread = channel?.unread ?? 0;
  const tail = Boolean(page && !page.after && bottom);
  useEffect(() => {
    if (!unread || !tail || !channelId) return;
    const check = () => {
      if (document.visibilityState === "visible" && (asked || wide())) read(channelId);
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [unread, tail, channelId, asked, read]);

  // ───────────── Переходы ─────────────
  const mark = (c: ChatChannel | undefined) => {
    if (!c) return;
    setMarks((all) => ({ ...all, [c.id]: { line: c.unread ? (c.readAt ?? "0") : null, replies: c.readAt ?? "0" } }));
  };
  const open = (id: string, extra: Params = {}) => {
    if (id !== channelId || !asked) {
      mark(channels.find((c) => c.id === id));
      setBottom(true);
      setEditing(null);
    }
    go({ k: id, ...extra }, Boolean(asked) && wide() && id === channelId);
  };
  const openPerson = async (personId: string) => {
    const result = await openDirectAction(personId);
    if (!result.ok) return toast(copy.failed);
    await refresh();
    open(result.data);
  };
  const openHit = (hit: ChatHit) => {
    lookedFor.current = null;
    open(hit.channelId, hit.parentId ? { w: hit.parentId, m: hit.parentId } : { m: hit.id });
  };
  const openThread = (m: ChatMessage) => {
    const root = m.parentId ?? m.id;
    if (m.replies) setSeenThreads((all) => ({ ...all, [root]: m.replies!.lastAt }));
    setEditing(null);
    go({ k: m.channelId, w: root }, threadId !== null);
    if (threadId === root) side.current?.focus();
  };
  const closeThread = () => {
    if (editing?.parentId) setEditing(null);
    go({ k: channelId }, true);
  };

  // ───────────── Сообщения ─────────────
  const deliver = async (m: ChatMessage) => {
    apply({ ...m, state: "sending" });
    const result = await sendMessageAction({
      id: m.id, channelId: m.channelId, parentId: m.parentId, body: m.body, fileIds: m.files.map((f) => f.id),
    }).catch(() => ({ ok: false }) as const);
    apply(result.ok ? result.data : { ...m, state: "failed" });
  };
  const send = (parentId: string | null) => async (body: string, files: ChatFile[]) => {
    if (!channelId) return;
    if (!parentId && page?.after) await latest(channelId);
    const list = parentId ? threads[parentId] : pages[channelId]?.items;
    // Часы компьютера могут отставать: своё новое сообщение всё равно встаёт последним.
    const after = Date.parse(list?.at(-1)?.createdAt ?? "") || 0;
    void deliver({
      id: crypto.randomUUID(), channelId, parentId, authorId: me, body, files, createdAt: new Date(Math.max(Date.now(), after + 1)).toISOString(),
      editedAt: null, deleted: false, reactions: [], tasks: [], refs: [], replies: null,
    });
  };
  const saveEdit = async (body: string) => {
    if (!editing) return;
    const m = editing;
    setEditing(null);
    if (body === m.body) return;
    apply({ ...m, body, refs: m.refs, editedAt: new Date().toISOString() });
    const result = await editMessageAction(m.id, body).catch(() => ({ ok: false }) as const);
    if (result.ok) return apply(result.data);
    toast(copy.failed);
    void fetchMessage(m.id);
  };
  const startEdit = (m: ChatMessage) => {
    setDraft(`edit:${m.id}`, decodeMentions(m.body, people, copy.someone));
    setEditing(m);
  };
  const editLast = (items: ChatMessage[] | null | undefined) => () => {
    const m = items?.findLast((x) => x.authorId === me && !x.deleted && !x.state && x.body);
    if (m) startEdit(m);
  };
  const on: MessageHandlers = {
    onReact: async (m, emoji) => {
      const has = m.reactions.some((r) => r.emoji === emoji && r.users.includes(me));
      apply({ ...m, reactions: toggleReaction(m.reactions, emoji, me) });
      const result = await reactAction(m.id, emoji, !has).catch(() => ({ ok: false }) as const);
      if (result.ok) return;
      toast(copy.failed);
      void fetchMessage(m.id);
    },
    onReply: openThread,
    onTask: setTask,
    onEdit: startEdit,
    onDelete: async (m) => {
      if (editing?.id === m.id) setEditing(null);
      apply({ ...m, deleted: true });
      const result = await deleteMessageAction(m.id, true).catch(() => ({ ok: false }) as const);
      if (!result.ok) {
        toast(copy.failed);
        return void fetchMessage(m.id);
      }
      toast(copy.message.removed, () => void deleteMessageAction(m.id, false).then(() => fetchMessage(m.id)));
    },
    onCopy: async (m, what) => {
      const link = `${location.origin}/czat?${new URLSearchParams({ k: m.channelId, ...(m.parentId ? { w: m.parentId, m: m.parentId } : { m: m.id }) })}`;
      try {
        await navigator.clipboard.writeText(what === "link" ? link : decodeMentions(m.body, people, copy.someone));
        toast(what === "link" ? copy.saved : copy.message.copied);
      } catch {
        toast(copy.failed);
      }
    },
    onRetry: (m) => void deliver(m),
    onDiscard: (m) => {
      const drop = (list: ChatMessage[]) => list.filter((x) => x.id !== m.id);
      setPages((all) => ({ ...all, ...(all[m.channelId] && { [m.channelId]: { ...all[m.channelId]!, items: drop(all[m.channelId]!.items) } }) }));
      setThreads((all) => ({ ...all, ...(m.parentId && all[m.parentId] && { [m.parentId]: drop(all[m.parentId]!) }) }));
    },
    onMenu: (message, anchor) => setMenu({ message, anchor, thread: Boolean(message.parentId) || message.id === threadId }),
  };

  const names = typing.filter((t) => t.channel === channelId).map((t) => nameOf(t.user));
  const composer = (parentId: string | null) => {
    if (!channel) return null;
    const mine = editing && (parentId ? editing.id === parentId || editing.parentId === parentId : editing.id !== threadId && !editing.parentId) ? editing : null;
    const base = parentId ? `watek:${parentId}` : channel.id;
    return (
      <Composer
        key={mine ? `edit:${mine.id}` : base} ref={parentId ? side : main} draftKey={mine ? `edit:${mine.id}` : base} channelId={channel.id}
        editing={Boolean(mine)} autoFocus={Boolean(mine) || !parentId === !threadId}
        placeholder={parentId ? copy.thread.placeholder : fill(copy.composer.placeholder, { name: titleOf(channel) })}
        onSend={mine ? (body) => void saveEdit(body) : (body, files) => void send(parentId)(body, files)}
        onCancelEdit={() => setEditing(null)} onEditLast={editLast(parentId ? thread : page?.items)}
      />
    );
  };

  const known = channel ? marks[channel.id] : undefined;
  const showInfo = channel?.kind === "client" && !threadId && info !== false;
  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-2">
      <div className={`min-h-0 min-w-0 lg:grid ${asked ? "hidden" : "grid"}`}>
        <Sidebar current={channelId} onOpen={open} onPerson={openPerson} onHit={openHit} onNewChannel={() => setDialog("new")} />
      </div>
      <div data-open={Boolean(asked)} className="cz-room hub-card">
        {channel && channelId ? (
          <>
            <Conversation
              key={channelId} channel={channel} page={page} mark={known?.line ?? null} target={target} typing={threadId ? [] : names}
              isFresh={(m) => {
                const from = seenThreads[m.id] ?? known?.replies;
                return Boolean(from && m.id !== threadId && m.replies && m.replies.lastAt > from && m.replies.users.some((u) => u !== me));
              }}
              composerRef={main} composer={composer(null)} hideInfo={!showInfo} on={on} onBack={() => go({})}
              onOlder={() => void more("przed")} onNewer={() => void more("po")}
              onLatest={async () => {
                go({ k: channelId, w: threadId }, true);
                await latest(channelId);
              }}
              onBottom={setBottom} onSettings={() => setDialog("edit")}
              onInfo={() => {
                const xl = matchMedia("(min-width: 1280px)").matches;
                setInfo(showInfo && (xl || info === true) ? false : true);
                if (threadId) closeThread();
              }}
            />
            <AnimatePresence initial={false} mode="popLayout">
              {(threadId || showInfo) && (
                <motion.aside
                  key={threadId ? `w${threadId}` : "info"} aria-label={threadId ? copy.thread.title : copy.room.info}
                  initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.14 } }}
                  transition={{ duration: 0.32, ease: EASE_OUT }} className={`cz-side ${!threadId && info === null ? "max-xl:!hidden" : ""}`}
                >
                  {threadId ? (
                    <ThreadPanel items={thread} typing={names} composerRef={side} composer={composer(threadId)} on={on} onClose={closeThread} />
                  ) : (
                    <ClientSide key={channel.clientId} clientId={channel.clientId!} stage={channel.stage} onClose={() => setInfo(false)} />
                  )}
                </motion.aside>
              )}
            </AnimatePresence>
          </>
        ) : <NoConversation />}
      </div>
      <MessageMenu state={menu} onClose={() => setMenu(null)} on={on} />
      <TaskDialog
        message={task} clientId={channel?.clientId ?? null} onClose={() => setTask(null)}
        onDone={(m) => {
          apply(m);
          setTask(null);
        }}
      />
      <ChannelDialog
        open={dialog !== null} channel={dialog === "edit" ? channel : undefined} onClose={() => setDialog(null)}
        onCreated={(id) => {
          setDialog(null);
          open(id);
        }}
        onHidden={() => {
          setDialog(null);
          go({}, true);
        }}
      />
    </div>
  );
}
