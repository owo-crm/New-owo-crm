import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarDays,
  Receipt,
  FileSignature,
  Inbox,
  LayoutDashboard,
  Building2,
  Megaphone,
  Layers,
  Mail,
  PlugZap,
  Settings,
  Upload,
  Users,
} from "lucide-react";
import type { MessageKey } from "@/lib/i18n";

/**
 * Навигация (решение 032): все разделы видны сразу, по группам — Praca · Pieniądze · Firma.
 * Ничего не прячется в «Ustawienia». Общий модуль для серверной оболочки и клиентского меню.
 */
export type NavItem = {
  href: string;
  label: MessageKey;
  icon: React.ComponentType<{ className?: string }>;
  /** Другие адреса, которые подсвечивают этот пункт. */
  also?: string[];
  /** Подсвечивать только точный адрес (а не вложенные). */
  exact?: boolean;
  /** Модуль абонемента, без которого пункт скрыт. */
  module?: string;
  /** Только для кабинета агентства. */
  agency?: boolean;
  /** Только владелец/админ бизнеса. */
  admin?: boolean;
  /** Пресеты, в которых пункт не нужен (например, договоры мероприятий у агента недвижимости). */
  hideFor?: string[];
  /** Tylko dla tych pakietów (np. nieruchomości — agent nieruchomości). */
  only?: string[];
};

export type NavGroup = { label: MessageKey; items: NavItem[] };

export const DASHBOARD: NavItem = {
  href: "/dzisiaj",
  label: "nav.dashboard",
  icon: LayoutDashboard,
};
export const LEADS: NavItem = { href: "/leady", label: "nav.leads", icon: Inbox };
export const CONTRACTS: NavItem = {
  href: "/umowy",
  label: "nav.contracts",
  icon: FileSignature,
  module: "documents",
  hideFor: ["real-estate"],
};
export const PROPERTIES: NavItem = {
  href: "/nieruchomosci",
  label: "nav.properties",
  icon: Building2,
  only: ["real-estate"],
};
export const CALENDAR: NavItem = {
  href: "/kalendarz",
  label: "nav.calendar",
  icon: CalendarDays,
  module: "calendar",
};
/** Новый интерфейс (OWO Ads, Adam): отдельные пункты по прототипу. */
export const CLIENTS: NavItem = {
  href: "/agencja/klienci",
  label: "nav.clients",
  icon: Briefcase,
  agency: true,
};
export const ORDERS: NavItem = {
  href: "/agencja/zlecenia",
  label: "nav.orders",
  icon: Receipt,
  agency: true,
};
export const AGENCY: NavItem = {
  href: "/agencja",
  label: "nav.agency",
  icon: Briefcase,
  agency: true,
  also: ["/agencja/klienci", "/agencja/zlecenia"],
  exact: true,
};
export const SERVICES: NavItem = {
  href: "/agencja/uslugi",
  label: "agency.services.title",
  icon: Layers,
  agency: true,
};
export const ADS: NavItem = { href: "/reklama", label: "nav.ads", icon: Megaphone };
export const STATS: NavItem = {
  href: "/statystyka",
  label: "nav.stats",
  icon: BarChart3,
  also: ["/finanse"],
};
export const MAIL: NavItem = {
  href: "/poczta",
  label: "nav.mail",
  icon: Mail,
  module: "documents",
};
export const TEAM: NavItem = { href: "/ustawienia/zespol", label: "settings.team", icon: Users };
export const CHANNELS: NavItem = {
  href: "/ustawienia/zrodla",
  label: "settings.channels",
  icon: PlugZap,
  admin: true,
};
export const NOTIFICATIONS: NavItem = {
  href: "/ustawienia/powiadomienia",
  label: "settings.notifications",
  icon: Bell,
};
export const IMPORT: NavItem = {
  href: "/ustawienia/import",
  label: "settings.import",
  icon: Upload,
  admin: true,
  hideFor: ["real-estate"],
};
export const SETTINGS: NavItem = {
  href: "/ustawienia",
  label: "nav.settings",
  icon: Settings,
  exact: true,
};

export const NAV_GROUPS: NavGroup[] = [
  { label: "nav.groupWork", items: [DASHBOARD, LEADS, CONTRACTS, CALENDAR, MAIL] },
  { label: "nav.groupMoney", items: [ADS, AGENCY, SERVICES] },
  { label: "nav.groupCompany", items: [TEAM, SETTINGS] },
];

/**
 * Экраны, которые открывают редко или один раз при подключении: в боковом меню их нет,
 * они живут внутри «Ustawienia». В поиске ⌘K остаются, чтобы до них можно было дойти сразу.
 */
export const SETTINGS_ONLY: NavItem[] = [CHANNELS, NOTIFICATIONS, IMPORT, STATS];

/** Меню нового интерфейса (прототип): Praca · Pieniądze · Firma. */
export const CABINET_GROUPS: NavGroup[] = [
  { label: "nav.groupWork", items: [DASHBOARD, LEADS, CLIENTS, PROPERTIES, CALENDAR, MAIL] },
  { label: "nav.groupMoney", items: [ADS, ORDERS] },
  { label: "nav.groupCompany", items: [TEAM, SETTINGS] },
];

export const NAV_ALL = [
  ...new Set([
    ...NAV_GROUPS.flatMap((g) => g.items),
    ...CABINET_GROUPS.flatMap((g) => g.items),
    AGENCY,
    SERVICES,
    ...SETTINGS_ONLY,
  ]),
];

export function groupsFor(ctx: NavContext) {
  return ctx.preset === "agency" || ctx.preset === "real-estate" ? CABINET_GROUPS : NAV_GROUPS;
}

export type NavContext = { agency: boolean; modules: string[]; admin: boolean; preset?: string };

export function visible(item: NavItem, ctx: NavContext) {
  if (item.agency && !ctx.agency) return false;
  if (item.module && !ctx.modules.includes(item.module)) return false;
  if (item.admin && !ctx.admin) return false;
  if (item.only && !(ctx.preset && item.only.includes(ctx.preset))) return false;
  if (item.hideFor && ctx.preset && item.hideFor.includes(ctx.preset)) return false;
  return true;
}

/** Плоский список для поиска ⌘K. */
export function navItems(ctx: NavContext) {
  return NAV_ALL.filter((i) => visible(i, ctx));
}
