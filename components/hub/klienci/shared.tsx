"use client";

import { useTransition } from "react";
import {
  ChartLine, FolderOpen, Globe, LayoutDashboard, Link2, Megaphone, PenTool, Search, SearchCheck, Server, type LucideIcon,
} from "lucide-react";
import type pl from "@/messages/pl.json";
import { setStageAction, type StageResult } from "@/lib/hub/client-actions";
import { LIVE, STEPS, daysSince, type ClientLink, type HubClient, type LinkKind } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import type { HubProfile } from "@/lib/hub/profile";
import { hueOf } from "../avatar";
import { useToast } from "../ui";

/** Только тип: сами тексты страница-сервер передаёт через props. */
export type ClientsCopy = (typeof pl)["hub"]["clients"];
export type UiCopy = (typeof pl)["hub"]["ui"];
export type Partner = Pick<HubProfile, "userId" | "firstName" | "lastName" | "email">;

export const LINK_ICON: Record<LinkKind, LucideIcon> = {
  site: Globe,
  crm: LayoutDashboard,
  meta_ads: Megaphone,
  google_ads: Search,
  analytics: ChartLine,
  search_console: SearchCheck,
  drive: FolderOpen,
  figma: PenTool,
  hosting: Server,
  other: Link2,
};
export const linkName = (link: ClientLink, copy: ClientsCopy) => (link.kind === "other" && link.label) || copy.links[link.kind];

export const stageName = (stage: number, copy: ClientsCopy) => (stage >= LIVE ? copy.live : copy.steps[STEPS[stage]]);

export function sinceText(client: HubClient, now: string, copy: ClientsCopy) {
  const n = daysSince(client.stageSince, new Date(now));
  return n === 0 ? copy.today : n === 1 ? copy.yesterday : fill(copy.days, { n });
}

/** Значок клиента: буква в своём цвете, у запущенных зелёный. */
export function ClientTile({ client, size = 36 }: { client: Pick<HubClient, "name" | "stage">; size?: number }) {
  const live = client.stage >= LIVE;
  return (
    <span
      aria-hidden
      className="hub-av hub-h"
      style={
        {
          "--h": hueOf(client.name),
          width: size,
          height: size,
          borderRadius: size * 0.3,
          fontSize: size * 0.44,
          ...(live && { background: "var(--ok-soft)", color: "var(--ok)" }),
        } as React.CSSProperties
      }
    >
      {[...client.name][0]?.toUpperCase()}
    </span>
  );
}

/** Правка одного клиента на экране до ответа сервера (для useOptimistic). */
export type ClientPatch = { id: string; next: Pick<HubClient, "stage" | "stageSince"> };

/**
 * Меняет этап клиента, с кнопкой «Cofnij». patch — функция useOptimistic: на экране меняется сразу,
 * а после ответа (или ошибки) остаётся то, что в базе. Быстрые нажатия подряд друг друга не перебивают.
 */
export function useStageChange(copy: ClientsCopy, ui: UiCopy, patch: (p: ClientPatch) => void) {
  const toast = useToast();
  const [, start] = useTransition();
  const save = (client: HubClient, to: number, since?: string, reached?: { stage: number }) =>
    start(async () => {
      patch({ id: client.id, next: { stage: to, stageSince: since ?? new Date().toISOString() } });
      const res: StageResult = await setStageAction(client.id, client.stage, to, since).catch(() => ({ ok: false, error: ui.failed }));
      if (!res.ok) toast(res.error ?? ui.failed);
      else if (reached) reached.stage = res.stage;
    });
  return (client: HubClient, to: number) => {
    // Сервер мог уйти дальше `to` (следующий шаг уже закрыт в задачах): «Cofnij» возвращает оттуда.
    const reached = { stage: to };
    save(client, to, undefined, reached);
    const { name } = client;
    const text =
      to >= LIVE
        ? fill(copy.liveToast, { name })
        : to > client.stage
          ? fill(copy.doneToast, { name, step: copy.steps[STEPS[to - 1]] })
          : fill(copy.backToast, { name, step: copy.steps[STEPS[to]] });
    toast(text, () => save({ ...client, stage: reached.stage }, client.stage, client.stageSince));
  };
}
