"use client";

/**
 * Связь с чатом для всего Hub: одна на вкладку. Держит поток событий, счётчики каналов (их показывает и меню)
 * и список тех, кто сейчас в сети. Сами сообщения живут на странице «Czat».
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ChatChannel, ChatEvent } from "@/lib/hub/czat/chat";

/** resync: связь появилась (или вернулась), всё могло измениться. */
export type LiveEvent = ChatEvent | { kind: "resync" };
type Listener = (event: LiveEvent) => void;
type Live = {
  channels: ChatChannel[];
  online: string[];
  connected: boolean;
  refresh: () => Promise<void>;
  /** Канал прочитан: счётчик гаснет сразу, не дожидаясь сервера. */
  read: (channelId: string) => void;
  subscribe: (listener: Listener) => () => void;
};
const LiveContext = createContext<Live | null>(null);

export function useChatLive() {
  const live = useContext(LiveContext);
  if (!live) throw new Error("useChatLive poza ChatLiveProvider");
  return live;
}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  const res = await fetch(`/czat/api/${path}`, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`czat ${res.status}`);
  return (await res.json()) as T;
}
/** Сигналы без ответа: печатаю, прочитано. Потерялся один, ничего страшного. */
export const post = (path: string) => void fetch(`/czat/api/${path}`, { method: "POST" }).catch(() => {});

export function ChatLiveProvider({ initial, children }: { initial: ChatChannel[]; children: ReactNode }) {
  const [channels, setChannels] = useState(initial);
  const [online, setOnline] = useState<string[]>([]);
  const [connected, setConnected] = useState(true);
  const listeners = useRef(new Set<Listener>());
  const asked = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++asked.current;
    const list = await getJson<ChatChannel[]>("kanaly").catch(() => null);
    // Ответы могут прийти не по порядку: берём только последний запрос.
    if (list && turn === asked.current) setChannels(list);
  }, []);
  const read = useCallback((channelId: string) => {
    asked.current++;
    setChannels((all) => all.map((c) => (c.id === channelId ? { ...c, unread: 0, mentions: 0 } : c)));
    post(`przeczytane?id=${channelId}`);
  }, []);
  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  useEffect(() => {
    let source: EventSource | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lost: ReturnType<typeof setTimeout> | undefined;
    let again: ReturnType<typeof setTimeout> | undefined;
    let wait = 2_000;
    let hiddenAt = 0;
    const emit = (event: LiveEvent) => listeners.current.forEach((fn) => fn(event));
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 120);
    };
    const connect = () => {
      source?.close();
      clearTimeout(again);
      source = new EventSource("/czat/strumien");
      source.onopen = () => {
        clearTimeout(lost);
        lost = undefined;
        wait = 2_000;
        setConnected(true);
        soon();
        emit({ kind: "resync" });
      };
      source.onerror = () => {
        // Плановое переподключение занимает пару секунд: о нём не сообщаем.
        lost ??= setTimeout(() => setConnected(false), 8_000);
        // Сервер ответил ошибкой (например, идёт выкладка): браузер сам больше не пробует, пробуем мы, всё реже.
        if (source?.readyState !== EventSource.CLOSED) return;
        clearTimeout(again);
        again = setTimeout(connect, wait);
        wait = Math.min(wait * 2, 60_000);
      };
      source.onmessage = (e: MessageEvent<string>) => {
        const event = JSON.parse(e.data) as ChatEvent;
        if (event.kind === "online") return setOnline(event.users);
        if (event.kind !== "typing") soon();
        emit(event);
      };
    };
    connect();
    // Телефон усыпляет вкладку, и поток может оказаться мёртвым, хотя числится открытым. После минуты сна открываем новый.
    const wake = () => {
      if (document.visibilityState !== "visible") hiddenAt = Date.now();
      else if (source?.readyState === EventSource.CLOSED || (hiddenAt && Date.now() - hiddenAt > 60_000)) connect();
    };
    const offline = () => setConnected(false);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", connect);
    window.addEventListener("offline", offline);
    return () => {
      source?.close();
      clearTimeout(timer);
      clearTimeout(lost);
      clearTimeout(again);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", connect);
      window.removeEventListener("offline", offline);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ channels, online, connected, refresh, read, subscribe }),
    [channels, online, connected, refresh, read, subscribe],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
