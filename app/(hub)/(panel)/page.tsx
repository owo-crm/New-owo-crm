import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, Phone, UserRound } from "lucide-react";
import { Avatar } from "@/components/hub/avatar";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { hubEmails } from "@/lib/hub/access";
import { formatPhone, fullName, missingFields } from "@/lib/hub/profile";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";

export const metadata: Metadata = { title: t("hub.nav.today") };

const today = () =>
  new Intl.DateTimeFormat("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Warsaw",
  }).format(new Date());

export default async function TodayPage() {
  const { userId, organizationId, profile } = await requireHub();
  const team = await listTeam(getDb(), userId, organizationId);
  const joined = new Set(team.map((p) => p.email));
  const waiting = hubEmails(process.env.HUB_EMAILS).filter((e) => !joined.has(e));
  const missing = missingFields(profile);

  return (
    <div className="mx-auto w-full max-w-[880px] px-5 py-7 md:px-10 md:py-10">
      <p className="text-ink-faint first-letter:uppercase">{today()}</p>
      <h1 className="hub-h mt-1 text-[26px] leading-tight md:text-[30px]">
        {t("hub.today.greeting", { name: profile.firstName || profile.email })}
      </h1>

      {missing.length > 0 && (
        <section className="hub-card mt-7 grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center sm:p-5">
          <span className="grid size-9 flex-none place-items-center rounded-[9px] bg-[var(--hub-el-soft)] text-[var(--hub-el-ink)]">
            <UserRound size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-semibold">{t("hub.today.profileTitle")}</h2>
            <p className="mt-0.5 text-ink-soft">
              {t("hub.today.profileMissing", {
                fields: missing.map((k) => t(`hub.profile.fields.${k}`)).join(", "),
              })}
            </p>
          </div>
          <Link href="/profil" className="hub-btn hub-btn-pri col-start-2 justify-self-start sm:col-start-3">
            {t("hub.today.profileCta")}
            <ArrowRight size={16} strokeWidth={1.75} />
          </Link>
        </section>
      )}

      <section className="mt-10" aria-labelledby="team">
        <h2 id="team" className="hub-sec">
          {t("hub.today.team")}
        </h2>
        <ul className="hub-card mt-3 divide-y divide-line">
          {team.map((p) => (
            <li key={p.userId} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar profile={p} size={34} />
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{fullName(p) || p.email}</span>
                    {p.userId === userId && (
                      <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
                        {t("hub.today.you")}
                      </span>
                    )}
                  </p>
                  {p.title && <p className="truncate text-ink-faint">{p.title}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pl-[46px] text-ink-soft sm:pl-0">
                {p.phone && (
                  <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1.5 hover:text-ink">
                    <Phone size={14} strokeWidth={1.75} className="text-ink-faint" />
                    {formatPhone(p.phone)}
                  </a>
                )}
                <a href={`mailto:${p.email}`} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ink">
                  <Mail size={14} strokeWidth={1.75} className="flex-none text-ink-faint" />
                  <span className="truncate">{p.email}</span>
                </a>
              </div>
            </li>
          ))}
          {waiting.map((email) => (
            <li key={email} className="flex items-center gap-3 px-4 py-3.5">
              <span
                aria-hidden
                className="grid size-[34px] flex-none place-items-center rounded-full border border-dashed border-line-strong text-ink-faint"
              >
                <UserRound size={16} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-ink-soft">{email}</p>
                <p className="text-ink-faint">{t("hub.today.waiting")}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-8 text-ink-faint">{t("hub.today.soon")}</p>
    </div>
  );
}
