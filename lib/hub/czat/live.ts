import "server-only";
import { createListener } from "@/lib/db";
import type { ChatEvent } from "./chat";

/**
 * Чат в реальном времени: одно соединение LISTEN hub_chat на весь сервер раздаёт события открытым вкладкам (SSE).
 * В событии только id, текст вкладка забирает сама через RLS. Кто в сети, считается по вкладкам этого сервера:
 * у Hub он один. Если серверов станет больше, сообщения дойдут, а точки «w sieci» будут неполными.
 */
export type Tab = { userId: string; organizationId: string; send: (event: ChatEvent) => void; close: () => void };
/** to: кому можно узнать о событии (личный канал). Пусто = всей команде. */
type Signal = { org: string; to?: string[] | null } & ChatEvent;
type Live = { tabs: Set<Tab>; ready: Promise<void> | null };

const globalForLive = globalThis as typeof globalThis & { __hubChat?: Live };
const live = (globalForLive.__hubChat ??= { tabs: new Set(), ready: null });

/** Обновление страницы не должно мигать точкой «w sieci». */
const LEAVE_DELAY = 4_000;

async function connect() {
  const client = createListener();
  let over = false;
  const lost = (error?: unknown) => {
    if (over) return;
    over = true;
    live.ready = null;
    if (error) console.error("[hub] czat LISTEN:", error);
    client.end().catch(() => {});
    // События за время обрыва потеряны: вкладки сами переподключатся и всё перечитают.
    for (const tab of [...live.tabs]) tab.close();
  };
  client.on("error", lost);
  client.on("end", () => lost());
  client.on("notification", ({ payload }) => {
    if (!payload) return;
    const { org, to, ...event } = JSON.parse(payload) as Signal;
    broadcast(org, event as ChatEvent, to);
  });
  try {
    await client.connect();
    await client.query("listen hub_chat");
  } catch (error) {
    lost(error);
    throw error;
  }
}

function broadcast(org: string, event: ChatEvent, to?: string[] | null) {
  for (const tab of live.tabs) if (tab.organizationId === org && (!to || to.includes(tab.userId))) tab.send(event);
}

const online = (org: string) => [...new Set([...live.tabs].filter((t) => t.organizationId === org).map((t) => t.userId))];
const announce = (org: string) => broadcast(org, { kind: "online", users: online(org) });

/** Подключает вкладку и возвращает функцию отключения. Ошибка = базы нет, браузер попробует снова. */
export async function subscribe(tab: Tab) {
  await (live.ready ??= connect());
  live.tabs.add(tab);
  announce(tab.organizationId);
  return () => {
    if (live.tabs.delete(tab)) setTimeout(() => announce(tab.organizationId), LEAVE_DELAY).unref();
  };
}
