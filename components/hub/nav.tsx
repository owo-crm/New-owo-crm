"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun } from "lucide-react";
import type { HubProfile } from "@/lib/hub/profile";
import { Avatar } from "./avatar";

export type NavLabels = { main: string; today: string; profile: string; name: string };

// Только готовые разделы: Klienci, Zadania, Poczta появятся здесь, когда будут сделаны.
const items = (l: NavLabels) => [{ href: "/", icon: Sun, label: l.today }];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

/**
 * Компьютер: узкая колонка слева (как в макетах). Телефон: панель снизу.
 * Тексты приходят с сервера: так в браузер не уходит весь messages/pl.json.
 */
export function HubNav({
  me,
  labels,
}: {
  me: Pick<HubProfile, "userId" | "firstName" | "lastName" | "email">;
  labels: NavLabels;
}) {
  const pathname = usePathname();
  const ITEMS = items(labels);
  const profileActive = isActive(pathname, "/profil");
  return (
    <>
      <nav
        aria-label={labels.main}
        className="sticky top-0 hidden h-dvh w-16 flex-none flex-col items-center gap-1 border-r border-line py-3.5 md:flex"
      >
        <Link
          href="/"
          aria-label={labels.name}
          className="mb-3.5 grid size-[34px] place-items-center rounded-[9px] bg-accent"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hub/owo-mascot.svg" alt="" width={14} height={20} />
        </Link>
        {ITEMS.map(({ href, icon: Icon, label }) => {
          const on = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              aria-current={on ? "page" : undefined}
              className={`relative grid size-10 place-items-center rounded-[10px] transition-colors ${
                on ? "bg-surface-2 text-ink" : "text-ink-faint hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {on && <span aria-hidden className="absolute -left-3 top-2.5 h-5 w-[3px] rounded-sm bg-accent" />}
              <Icon size={20} strokeWidth={1.75} />
            </Link>
          );
        })}
        <div className="flex-1" />
        <Link
          href="/profil"
          title={labels.profile}
          aria-label={labels.profile}
          aria-current={profileActive ? "page" : undefined}
          className={`grid size-10 place-items-center rounded-full ${profileActive ? "ring-2 ring-accent" : ""}`}
        >
          <Avatar profile={me} size={30} />
        </Link>
      </nav>

      <nav
        aria-label={labels.main}
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {ITEMS.map(({ href, icon: Icon, label }) => {
          const on = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                on ? "text-ink" : "text-ink-faint"
              }`}
            >
              <Icon size={20} strokeWidth={1.75} />
              {label}
            </Link>
          );
        })}
        <Link
          href="/profil"
          aria-current={profileActive ? "page" : undefined}
          className={`flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
            profileActive ? "text-ink" : "text-ink-faint"
          }`}
        >
          <Avatar profile={me} size={22} />
          {labels.profile}
        </Link>
      </nav>
    </>
  );
}
