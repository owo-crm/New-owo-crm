"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, House, Mail, MessagesSquare, Moon, Plug, SquareCheckBig, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { fill } from "@/lib/hub/fill";
import type { HubProfile } from "@/lib/hub/profile";
import { Avatar } from "./avatar";
import { useChatLive } from "./czat/live";
import { currentTheme, setHubTheme } from "./look";
import { EASE_MOVE, EASE_OUT } from "./ui";

export type NavLabels = {
  main: string;
  today: string;
  clients: string;
  tasks: string;
  mail: string;
  chat: string;
  /** «Czat, nieprzeczytane: {n}» для чтения с экрана. */
  chatNew: string;
  connections: string;
  profile: string;
  name: string;
  theme: string;
};

// В меню видны только готовые разделы: сделал страницу → ready: true.
const ITEMS = [
  { key: "today", href: "/", icon: House, ready: true },
  { key: "clients", href: "/klienci", icon: Building2, ready: true },
  { key: "tasks", href: "/zadania", icon: SquareCheckBig, ready: true },
  { key: "mail", href: "/poczta", icon: Mail, ready: true },
  { key: "chat", href: "/czat", icon: MessagesSquare, ready: true },
  // На телефоне в панели нет места: туда ведёт ссылка из профиля.
  { key: "connections", href: "/polaczenia", icon: Plug, ready: true, desktop: true },
] as const;

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

/** Счётчик у «Czat»: число, если пишут лично мне, и точка, если просто есть новое. */
function ChatBadge() {
  const { channels } = useChatLive();
  const mine = channels.reduce((n, c) => n + c.mentions, 0);
  const any = channels.some((c) => c.unread > 0);
  return (
    <AnimatePresence initial={false}>
      {any && (
        <motion.span
          key={mine ? "mine" : "any"}
          aria-hidden
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className={`absolute rounded-full bg-brand text-white ${
            mine ? "-top-1.5 left-[55%] grid h-[17px] min-w-[17px] place-items-center px-1 text-[11px] leading-none font-bold tabular-nums" : "-top-0.5 -right-1 size-2"
          }`}
        >
          {mine ? (mine > 99 ? "99+" : mine) : null}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/**
 * Док из CRM Адама. Компьютер: пилюля слева. Телефон: панель снизу с подписями.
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
  const items = ITEMS.filter((i) => i.ready);
  const unread = useChatLive().channels.reduce((n, c) => n + c.unread, 0);
  const nameOf = (key: (typeof ITEMS)[number]["key"]) => (key === "chat" && unread ? fill(labels.chatNew, { n: unread }) : labels[key]);
  const profileActive = isActive(pathname, "/profil");
  const tip =
    "pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-10 -translate-y-1/2 rounded-[10px] px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-ink opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-hover:delay-300 group-focus-visible:opacity-100";
  const spot = "absolute inset-0 rounded-full bg-white/[.14]";
  const slide = { duration: 0.42, ease: EASE_MOVE };
  return (
    <>
      <nav
        aria-label={labels.main}
        className="hub-dock fixed top-1/2 left-3.5 z-30 hidden -translate-y-1/2 flex-col items-center gap-1 rounded-full p-2 md:flex"
      >
        <Link href="/" aria-label={labels.name} className="mb-1.5 grid size-11 place-items-center rounded-full bg-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hub/owo-mascot.svg" alt="" width={16} height={23} />
        </Link>
        {items.map(({ key, href, icon: Icon }) => {
          const on = isActive(pathname, href);
          return (
            <Link
              key={key}
              href={href}
              aria-label={nameOf(key)}
              aria-current={on ? "page" : undefined}
              className={`group relative grid size-11 place-items-center rounded-full transition-opacity duration-150 ${on ? "" : "opacity-65 hover:opacity-100"}`}
            >
              {on && <motion.span layoutId="hub-dock" aria-hidden className={spot} transition={slide} />}
              <span className="relative">
                <Icon size={19} strokeWidth={1.75} />
                {key === "chat" && <ChatBadge />}
              </span>
              <span aria-hidden className={`hub-float ${tip}`}>
                {labels[key]}
              </span>
            </Link>
          );
        })}
        <span aria-hidden className="my-1 h-px w-6 bg-white/15" />
        <button
          type="button"
          aria-label={labels.theme}
          onClick={(e) => setHubTheme(currentTheme() === "dark" ? "light" : "dark", e.currentTarget)}
          className="group relative grid size-11 cursor-pointer place-items-center rounded-full opacity-65 transition-opacity duration-150 hover:opacity-100"
        >
          <Moon size={19} strokeWidth={1.75} className="[.hub[data-theme=dark]_&]:hidden" />
          <Sun size={19} strokeWidth={1.75} className="hidden [.hub[data-theme=dark]_&]:block" />
          <span aria-hidden className={`hub-float ${tip}`}>
            {labels.theme}
          </span>
        </button>
        <Link
          href="/profil"
          aria-label={labels.profile}
          aria-current={profileActive ? "page" : undefined}
          className="group relative grid size-11 place-items-center rounded-full"
        >
          {profileActive && <motion.span layoutId="hub-dock" aria-hidden className={spot} transition={slide} />}
          <span className="relative">
            <Avatar profile={me} size={32} />
          </span>
          <span aria-hidden className={`hub-float ${tip}`}>
            {labels.profile}
          </span>
        </Link>
      </nav>

      <nav
        aria-label={labels.main}
        className="hub-dock hub-dock-bar fixed inset-x-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[440px] rounded-[26px] p-1.5 md:hidden"
      >
        {[...items.filter((i) => !("desktop" in i)).map((i) => ({ ...i, label: labels[i.key] })), { key: "profile", href: "/profil", icon: null, label: labels.profile }].map(
          ({ key, href, icon: Icon, label }) => {
            const on = isActive(pathname, href);
            return (
              <Link
                key={key}
                href={href}
                aria-label={key === "chat" ? nameOf(key) : undefined}
                aria-current={on ? "page" : undefined}
                className={`relative flex h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[12px] leading-none font-semibold ${on ? "" : "opacity-65"}`}
              >
                {on && (
                  <motion.span layoutId="hub-bar" aria-hidden className="absolute inset-0 rounded-[20px] bg-white/[.14]" transition={slide} />
                )}
                <span className="relative">
                  {Icon ? <Icon size={20} strokeWidth={1.75} /> : <Avatar profile={me} size={20} />}
                  {key === "chat" && <ChatBadge />}
                </span>
                <span className="relative">{label}</span>
              </Link>
            );
          },
        )}
      </nav>
    </>
  );
}
