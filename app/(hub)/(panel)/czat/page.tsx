import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ChatApp } from "@/components/hub/czat/chat-page";
import { getDb } from "@/lib/db";
import { clientChannel, getMessage, getThread, listChannels, listMessages } from "@/lib/hub/czat/repository";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import { listTaskClients } from "@/lib/hub/tasks-repository";
import { t } from "@/lib/i18n";
import pl from "@/messages/pl.json";
import "./czat.css";

export const metadata: Metadata = { title: t("hub.nav.chat") };

const uuid = (value: unknown) => z.uuid().safeParse(value).data;

/** Адрес: k канал, w ветка, m сообщение. klient=… открывает канал клиента. */
export default async function Page({ searchParams }: PageProps<"/czat">) {
  const who = await requireHub();
  const db = getDb();
  const p = await searchParams;
  const clientId = uuid(p.klient);
  if (clientId) {
    const id = await clientChannel(db, who, clientId);
    redirect(id ? `/czat?k=${id}` : "/czat");
  }
  const target = uuid(p.m);
  const threadId = uuid(p.w);
  // Ссылка на ответ (например, из задачи): открываем его ветку.
  if (target && !threadId) {
    const message = await getMessage(db, who, target);
    if (message?.parentId) redirect(`/czat?k=${message.channelId}&w=${message.parentId}&m=${message.parentId}`);
  }
  const [channels, team, clients] = await Promise.all([
    listChannels(db, who),
    listTeam(db, who.userId, who.organizationId),
    listTaskClients(db, who.userId, who.organizationId),
  ]);
  // Без адреса на компьютере открыт первый общий канал, на телефоне список.
  const channel = p.k === undefined ? channels[0] : channels.find((c) => c.id === p.k);
  const [page, thread] = await Promise.all([
    channel ? listMessages(db, who, channel.id, target ? { around: target } : {}) : null,
    channel && threadId ? getThread(db, who, threadId) : null,
  ]);
  return (
    <div className="flex flex-col px-4 pt-4 lg:h-dvh lg:p-3 lg:pl-0">
      <ChatApp
        initial={{ channelId: channel?.id ?? null, page, thread, mark: channel?.unread ? (channel.readAt ?? "0") : null }}
        copy={pl.hub.chat} ui={pl.hub.ui} clientCopy={pl.hub.clients} taskStatus={pl.hub.tasks.status}
        me={who.userId} team={team} clients={clients} now={new Date().toISOString()}
      />
    </div>
  );
}
