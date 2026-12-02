import Link from "next/link";
import type { Metadata } from "next";
import {
  BarChart3,
  Bell,
  Building2,
  FileStack,
  ListChecks,
  LogOut,
  PlugZap,
  Upload,
} from "lucide-react";
import { PageHeader } from "@/components/app-shell/page";
import { Button } from "@/components/ui/button";
import { AvatarUpload } from "@/components/settings/avatar-upload";
import { uploadProfileAvatar } from "@/lib/avatars/actions";
import { avatarUrl } from "@/lib/avatars/image";
import { getOrganizations, requireOrganization } from "@/lib/auth/session";
import { DeleteCabinetButton } from "@/components/cabinet/delete-cabinet";
import { BusinessSwitcher } from "@/components/app-shell/business-switcher";
import { isAgency, isCabinetUi, isRealEstate } from "@/lib/presets";
import { signOut } from "@/lib/auth/actions";
import { t, type MessageKey } from "@/lib/i18n";

export const metadata: Metadata = { title: t("settings.title") };

const SECTIONS: {
  title: MessageKey;
  text: MessageKey;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { title: "settings.company", text: "settings.companyText", icon: Building2 },
  { title: "settings.templates", text: "settings.templatesText", icon: FileStack },
  { title: "settings.channels", text: "settings.channelsText", icon: PlugZap },
  { title: "settings.notifications", text: "settings.notificationsText", icon: Bell },
  { title: "settings.import", text: "settings.importText", icon: Upload },
  { title: "tasks.cfg.title", text: "tasks.cfg.settingsText", icon: ListChecks },
  // На телефоне у агентства в нижней панели «Agencja» — статистика доступна отсюда.
  { title: "nav.stats", text: "settings.statsText", icon: BarChart3 },
];

/** Цвет иконки раздела — чтобы список настроек не сливался. */
const TONE: Partial<Record<string, string>> = {
  "settings.company": "var(--accent)",
  "settings.templates": "var(--hold)",
  "settings.channels": "var(--info)",
  "settings.notifications": "var(--urgent)",
  "settings.import": "var(--ink-soft)",
  "nav.stats": "var(--info)",
};

const LINKS: Partial<Record<string, string>> = {
  "settings.company": "/ustawienia/firma",
  "settings.templates": "/ustawienia/szablony",
  "settings.notifications": "/ustawienia/powiadomienia",
  "settings.channels": "/ustawienia/zrodla",
  "settings.import": "/ustawienia/import",
  "tasks.cfg.title": "/ustawienia/etapy",
  "nav.stats": "/statystyka",
};

export default async function SettingsPage() {
  const { user, organization } = await requireOrganization();
  const organizations = await getOrganizations();
  // Agent nieruchomości: bez szablonu umowy eventowej i bez importu z arkusza bota Barowo.
  const hidden: MessageKey[] = isRealEstate(organization.industryPreset)
    ? ["settings.templates", "settings.import"]
    : [];
  // Etapy i szablony zadań — tylko kabinet agencji.
  if (!isCabinetUi(organization.industryPreset)) hidden.push("tasks.cfg.title");
  return (
    <>
      <PageHeader title={t("settings.title")} subtitle={t("settings.sub")} />
      {/* Przełącznik kabinetów schowany z menu: kabinet agencji wchodzi do kabinetu klienta z karty klienta. */}
      {isCabinetUi(organization.industryPreset) &&
      (organizations.length > 1 || user.isPlatformAdmin) ? (
        <div className="bg-surface border-line mb-4 max-w-sm rounded-xl border p-2">
          <p className="text-ink-faint px-2 pt-1 text-[11px] font-bold tracking-[0.08em] uppercase">
            {t("cab.switchCabinet")}
          </p>
          <BusinessSwitcher
            current={organization}
            organizations={organizations}
            canCreate={user.isPlatformAdmin}
          />
        </div>
      ) : null}
      <ul className="divide-line border-line bg-surface divide-y overflow-hidden rounded-xl border">
        {SECTIONS.filter((s) => !hidden.includes(s.title)).map(({ title, text, icon: Icon }) => (
          <li key={title} className="flex items-center gap-4 px-5 py-4">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-lg"
              style={{
                background: `color-mix(in srgb, ${TONE[title] ?? "var(--accent)"} 12%, transparent)`,
                color: TONE[title] ?? "var(--accent)",
              }}
            >
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t(title)}</p>
              <p className="text-ink-soft text-sm">{t(text)}</p>
            </div>
            {LINKS[title] ? (
              <Link
                href={LINKS[title]!}
                className="text-ink-soft hover:text-ink inline-flex min-h-11 items-center text-sm font-semibold"
              >
                {t("leads.open")}
              </Link>
            ) : (
              <span className="bg-surface-2 text-ink-soft rounded-full px-2.5 py-1 text-xs font-semibold">
                {t("common.soon")}
              </span>
            )}
          </li>
        ))}
      </ul>

      <Link href="/zainstaluj" className="mt-6 inline-flex min-h-11 items-center underline">
        {t("pwa.title")}
      </Link>
      <section className="mt-10">
        <h2 className="text-xl font-medium">{t("settings.account")}</h2>
        <p className="text-ink-soft mt-1">{t("settings.signedInAs", { email: user.email })}</p>
        <div className="border-line bg-surface mt-4 max-w-xl rounded-xl border p-5">
          <AvatarUpload
            kind="user"
            id={user.id}
            name={user.fullName || user.email}
            src={avatarUrl("u", user.id, user.avatarVersion)}
            title={t("avatar.photoTitle")}
            hint={t("avatar.photoHint")}
            action={uploadProfileAvatar}
          />
        </div>
        <form action={signOut} className="mt-4">
          <Button variant="secondary" type="submit">
            <LogOut />
            {t("auth.logout")}
          </Button>
        </form>
      </section>
      {user.isPlatformAdmin ? (
        <section
          className="bg-surface border-line mt-8 max-w-xl rounded-xl border p-4"
          aria-label={t("cab.cabinetDelete.section")}
        >
          <h2 className="text-[15px] font-semibold">{t("cab.cabinetDelete.section")}</h2>
          <p className="text-ink-soft mt-1 text-[13px]">{t("cab.cabinetDelete.sectionText")}</p>
          <ul className="divide-line mt-2 divide-y">
            {organizations.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className="truncate">{o.name}</span>
                <DeleteCabinetButton orgId={o.id} orgName={o.name} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
