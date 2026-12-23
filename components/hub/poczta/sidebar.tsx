"use client";

import Link from "next/link";
import {
  Bell, Clock, FileChartColumn, FileText, Inbox, LayoutTemplate, Reply, Send, TriangleAlert, type LucideIcon,
} from "lucide-react";
import type { Counts, Folder } from "@/lib/hub/poczta/types";
import { BoxAvatar, shortAddress, useMail } from "./context";
import { ComposeButton } from "./compose";

const ICONS: Record<Folder, LucideIcon> = {
  wszystkie: Inbox, odpowiedz: Reply, wyslane: Send, zaplanowane: Clock, szkice: FileText,
  raporty: FileChartColumn, powiadomienia: Bell, odbite: TriangleAlert,
};
const MAIN: Folder[] = ["wszystkie", "odpowiedz", "wyslane", "zaplanowane", "szkice"];
const SYSTEM: Folder[] = ["raporty", "powiadomienia", "odbite"];

export const folderHref = (folder: Folder) => (folder === "wszystkie" ? "/poczta" : `/poczta?f=${folder}`);

type Active = { folder?: Folder; boxId?: string; templates?: boolean };

function Item({ href, on, icon, label, note, count, urgent }: {
  href: string; on: boolean; icon: React.ReactNode; label: string; note?: string; count?: number; urgent?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={on ? "page" : undefined}
      className={`hub-row flex h-9 items-center gap-2.5 rounded-[11px] px-2.5 ${on ? "bg-[var(--glass-3)] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-ink-soft hover:text-ink"}`}
    >
      <span className="grid w-[22px] flex-none place-items-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate">
        {label}
        {note && <span className="text-ink-faint"> {note}</span>}
      </span>
      {count ? <span className={`text-[12.5px] tabular-nums ${urgent ? "font-semibold text-urgent" : "text-ink-faint"}`}>{count}</span> : null}
    </Link>
  );
}

/** Колонка папок (от 1024 px). На узких экранах вместо неё FolderStrip. */
export function Sidebar({ active, counts, templates }: { active: Active; counts: Counts; templates: number }) {
  const { copy, boxes } = useMail();
  const folder = (f: Folder) => {
    const Icon = ICONS[f];
    return (
      <Item
        key={f} href={folderHref(f)} on={active.folder === f && !active.boxId} label={copy.folders[f]} count={counts[f]}
        urgent={f === "odbite"} icon={<Icon size={17} strokeWidth={1.75} />}
      />
    );
  };
  return (
    <nav aria-label={copy.groups.main} className="hub-scroll hidden min-h-0 flex-col gap-0.5 overflow-y-auto px-1 pt-2 pb-3 lg:flex">
      <p className="hub-h px-2.5 pb-3 text-[24px] leading-tight">{copy.title}</p>
      <ComposeButton className="mb-3 w-full" />
      {MAIN.map(folder)}
      <h2 className="hub-sec px-2.5 pt-4 pb-1">{copy.groups.boxes}</h2>
      {boxes.filter((b) => b.kind !== "system").map((b) => (
        <Item
          key={b.id} href={`/poczta?s=${b.id}`} on={active.boxId === b.id} icon={<BoxAvatar box={b} />}
          label={shortAddress(b.address)} note={b.kind === "shared" ? copy.sharedBox : undefined} count={b.unread}
        />
      ))}
      <h2 className="hub-sec px-2.5 pt-4 pb-1">{copy.groups.system}</h2>
      {SYSTEM.map(folder)}
      <h2 className="hub-sec px-2.5 pt-4 pb-1">{copy.groups.tools}</h2>
      <Item
        href="/poczta/szablony" on={Boolean(active.templates)} label={copy.templatesTitle} count={templates}
        icon={<LayoutTemplate size={17} strokeWidth={1.75} />}
      />
    </nav>
  );
}

/** Телефон и планшет: те же папки одной прокручиваемой строкой. */
export function FolderStrip({ active, counts }: { active: Active; counts: Counts }) {
  const { copy, boxes } = useMail();
  const chip = (key: string, href: string, on: boolean, label: string, count?: number) => (
    <Link
      key={key} href={href} prefetch={false} aria-current={on ? "page" : undefined}
      className={`flex h-10 flex-none items-center gap-1.5 rounded-full px-3.5 font-semibold ${on ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink-soft"}`}
    >
      {label}
      {count ? <span className="text-[12.5px] tabular-nums opacity-75">{count}</span> : null}
    </Link>
  );
  return (
    <nav aria-label={copy.groups.main} className="hub-noscroll -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:hidden">
      {MAIN.map((f) => chip(f, folderHref(f), active.folder === f && !active.boxId, copy.folders[f], counts[f]))}
      {boxes.filter((b) => b.kind !== "system").map((b) =>
        chip(b.id, `/poczta?s=${b.id}`, active.boxId === b.id, shortAddress(b.address), b.unread),
      )}
      {SYSTEM.map((f) => chip(f, folderHref(f), active.folder === f && !active.boxId, copy.folders[f], counts[f]))}
      {chip("templates", "/poczta/szablony", Boolean(active.templates), copy.templatesTitle)}
    </nav>
  );
}
