"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Hash } from "lucide-react";
import { EVERYONE, type ChatChannel, type Mentionable } from "@/lib/hub/czat/chat";
import { fullName, type HubProfile } from "@/lib/hub/profile";
import type pl from "@/messages/pl.json";
import { Avatar } from "../avatar";
import { ClientTile } from "../klienci/shared";
import { useChatLive } from "./live";

/** Общее для страницы «Czat»: тексты, команда, время. */
export type ChatCopy = (typeof pl)["hub"]["chat"];
export type ChatData = {
  copy: ChatCopy;
  ui: (typeof pl)["hub"]["ui"];
  clientCopy: (typeof pl)["hub"]["clients"];
  taskStatus: (typeof pl)["hub"]["tasks"]["status"];
  me: string;
  team: HubProfile[];
  clients: { id: string; name: string }[];
  /** Время сервера, дальше обновляется раз в минуту: «Dziś» и часы совпадают при загрузке. */
  now: string;
  /** Имена для «@»: люди и «wszyscy». */
  people: Mentionable[];
};
const Context = createContext<ChatData | null>(null);
export const ChatDataProvider = ({ value, children }: { value: ChatData; children: ReactNode }) => (
  <Context.Provider value={value}>{children}</Context.Provider>
);
export function useChat() {
  const data = useContext(Context);
  if (!data) throw new Error("useChat poza ChatDataProvider");
  return data;
}

export const shortName = (p: HubProfile | undefined) => (p ? p.firstName || p.email : "");

/** Одинаковые имена различаются фамилией, иначе «@Jan» указывал бы на двоих. */
export function mentionables(team: HubProfile[], everyone: string): Mentionable[] {
  return [
    ...team.map((p) => {
      const twin = team.some((x) => x !== p && shortName(x).toLowerCase() === shortName(p).toLowerCase());
      return { id: p.userId, name: twin ? fullName(p) || p.email : shortName(p) };
    }),
    { id: EVERYONE, name: everyone },
  ];
}

export function useNames() {
  const { team, copy } = useChat();
  const person = (id: string | null) => team.find((p) => p.userId === id);
  return {
    person,
    nameOf: (id: string | null) => shortName(person(id)) || copy.someone,
    titleOf: (c: Pick<ChatChannel, "kind" | "name" | "personId">) =>
      c.kind === "direct" ? shortName(person(c.personId)) || copy.someone : c.kind === "team" ? `#${c.name}` : c.name,
  };
}

/** Аватар с точкой «w sieci». */
export function Presence({ profile, size }: { profile: HubProfile; size: number }) {
  const { online } = useChatLive();
  const on = online.includes(profile.userId);
  return (
    <span className="relative flex flex-none">
      <Avatar profile={profile} size={size} />
      <span aria-hidden data-on={on} className="cz-presence" />
    </span>
  );
}

export function ChannelMark({ channel, size }: { channel: Pick<ChatChannel, "kind" | "name" | "personId" | "stage">; size: number }) {
  const { person } = useNames();
  if (channel.kind === "client") return <ClientTile client={{ name: channel.name, stage: channel.stage ?? 0 }} size={size} />;
  const profile = person(channel.personId);
  if (profile) return <Presence profile={profile} size={size} />;
  return (
    <span aria-hidden className="grid flex-none place-items-center bg-surface-2 text-ink-soft" style={{ width: size, height: size, borderRadius: size * 0.3 }}>
      <Hash size={Math.round(size * 0.55)} strokeWidth={2} />
    </span>
  );
}
