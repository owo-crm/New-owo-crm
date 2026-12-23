"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, Clock, FileChartColumn, FileText, Inbox, LayoutTemplate, Reply, Send, Settings2, TriangleAlert, type LucideIcon,
} from "lucide-react";
import type { Counts, Folder } from "@/lib/hub/poczta/types";
import { Select } from "../dropdown";
import { BoxAvatar, shortAddress, useMail } from "./context";
import { ComposeButton } from "./compose";

const ICONS: Record<Folder, LucideIcon> = {
  wszystkie: Inbox, odpowiedz: Reply, wyslane: Send, zaplanowane: Clock, szkice: FileText,
  raporty: FileChartColumn, powiadomienia: Bell, odbite: TriangleAlert,
};
const MAIN: Folder[] = ["wszystkie", "odpowiedz", "wyslane", "zaplanowane", "szkice"];
const SYSTEM: Folder[] = ["raporty", "powiadomienia", "odbite"];

export const folderHref = (folder: Folder) => (folder === "wszystkie" ? "/poczta" : `/poczta?f=${folder}`);

const boxHref = (id: string) => `/poczta?s=${id}`;

type Active = { folder?: Folder; boxId?: string; page?: "templates" | "boxes" };

function Item({ href, on, icon, label, note, count, urgent, alert }: {
  href: string; on: boolean; icon: React.ReactNode; label: string; note?: string; count?: number; urgent?: boolean; alert?: string;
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
      {alert && <TriangleAlert role="img" aria-label={alert} size={15} strokeWidth={2} className="flex-none text-urgent" />}
      {count ? <span className={`text-[12.5px] tabular-nums ${urgent ? "font-semibold text-urgent" : "text-ink-faint"}`}>{count}</span> : null}
    </Link>
  );
}

/** Колонка папок (от 1024 px). На узких экранах вместо неё FolderPicker. */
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
          key={b.id} href={boxHref(b.id)} on={active.boxId === b.id} icon={<BoxAvatar box={b} />}
          label={shortAddress(b.address)} note={b.kind === "shared" ? copy.sharedBox : undefined} count={b.unread} alert={b.problem === "auth" ? copy.boxes.auth : undefined}
        />
      ))}
      <h2 className="hub-sec px-2.5 pt-4 pb-1">{copy.groups.system}</h2>
      {SYSTEM.map(folder)}
      <h2 className="hub-sec px-2.5 pt-4 pb-1">{copy.groups.tools}</h2>
      <Item
        href="/poczta/szablony" on={active.page === "templates"} label={copy.templatesTitle} count={templates}
        icon={<LayoutTemplate size={17} strokeWidth={1.75} />}
      />
      <Item href="/poczta/skrzynki" on={active.page === "boxes"} label={copy.boxes.title} icon={<Settings2 size={17} strokeWidth={1.75} />} />
    </nav>
  );
}

/** Телефон и планшет: та же навигация одним списком, чтобы папки не занимали несколько строк. */
export function FolderPicker({ active, counts, templates }: { active: Active; counts: Counts; templates: number }) {
  const { copy, boxes } = useMail();
  const router = useRouter();
  const [, start] = useTransition();
  const folder = (f: Folder) => {
    const Icon = ICONS[f];
    return { id: folderHref(f), label: copy.folders[f], hint: counts[f] || undefined, icon: <Icon size={17} strokeWidth={1.75} /> };
  };
  const options = [
    ...MAIN.map(folder),
    ...boxes.filter((b) => b.kind !== "system").map((b) => ({
      id: boxHref(b.id), label: shortAddress(b.address), hint: b.unread || undefined, icon: <BoxAvatar box={b} size={18} />,
    })),
    ...SYSTEM.map(folder),
    { id: "/poczta/szablony", label: copy.templatesTitle, hint: templates || undefined, icon: <LayoutTemplate size={17} strokeWidth={1.75} /> },
    { id: "/poczta/skrzynki", label: copy.boxes.title, icon: <Settings2 size={17} strokeWidth={1.75} /> },
  ];
  const value =
    active.page === "templates" ? "/poczta/szablony"
    : active.page === "boxes" ? "/poczta/skrzynki"
    : active.boxId ? boxHref(active.boxId)
    : folderHref(active.folder ?? "wszystkie");
  return <Select label={copy.groups.main} variant="pill" options={options} value={value} onChange={(href) => start(() => router.push(href))} />;
}
