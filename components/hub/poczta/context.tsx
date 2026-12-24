"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Bell, FileChartColumn, Users } from "lucide-react";
import type pl from "@/messages/pl.json";
import { firstNameFromEmail } from "@/lib/hub/access";
import { fullName, type HubProfile } from "@/lib/hub/profile";
import type { MailClient } from "@/lib/hub/poczta/repository";
import type { MailBox, MailTemplate } from "@/lib/hub/poczta/types";
import type { SignatureLabels } from "@/lib/hub/signature";
import { Avatar } from "../avatar";

/** Общие данные страницы «Poczta» и её тексты: чтобы не тянуть их через каждый компонент. */
export type MailData = {
  copy: (typeof pl)["hub"]["mail"];
  ui: (typeof pl)["hub"]["ui"];
  signature: SignatureLabels;
  me: HubProfile;
  team: HubProfile[];
  boxes: MailBox[];
  clients: MailClient[];
  templates: MailTemplate[];
  /** Время ответа сервера: даты в браузере и на сервере считаются одинаково. */
  now: string;
};
const MailContext = createContext<MailData | null>(null);

export function MailProvider({ value, children }: { value: MailData; children: ReactNode }) {
  return <MailContext.Provider value={value}>{children}</MailContext.Provider>;
}
export function useMail() {
  const data = useContext(MailContext);
  if (!data) throw new Error("useMail poza MailProvider");
  return data;
}

/** «Wyjdzie {when}» + { when } */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export const shortAddress = (address: string) => address.replace(/@.*/, "@");

/** Чьим именем подписано письмо: владелец личного ящика, для общего тот, кто пишет. */
export function senderProfile(box: MailBox | undefined, team: HubProfile[], me: HubProfile): HubProfile {
  if (!box || box.kind !== "personal") return me;
  return (
    team.find((p) => p.email === box.address) ?? {
      userId: "", email: box.address, firstName: firstNameFromEmail(box.address), lastName: "", title: "", phone: "", avatarVersion: null,
    }
  );
}

export function BoxAvatar(props: { box: MailBox | undefined; size?: number }) {
  const { team, me } = useMail();
  return <BoxMark {...props} team={team} me={me} />;
}

/** То же без контекста почты: для «Dziś». */
export function BoxMark({ box, team, me, size = 22 }: { box: MailBox | undefined; team: HubProfile[]; me: HubProfile; size?: number }) {
  if (box?.kind === "personal") return <Avatar profile={senderProfile(box, team, me)} size={size} />;
  const Icon = box?.kind === "shared" ? Users : box?.address.startsWith("raporty") ? FileChartColumn : Bell;
  return (
    <span aria-hidden className="grid flex-none place-items-center rounded-full bg-surface-2 text-ink-soft" style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.55)} strokeWidth={2} />
    </span>
  );
}

export const personName = (p: HubProfile) => fullName(p) || p.email;
