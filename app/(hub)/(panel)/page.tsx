import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Mail, Phone, UserRound } from "lucide-react";
import { Avatar } from "@/components/hub/avatar";
import { AutoRefresh } from "@/components/hub/poczta/auto-refresh";
import { TodayPage } from "@/components/hub/today/today-page";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { hubEmails } from "@/lib/hub/access";
import { listClients } from "@/lib/hub/clients-repository";
import { loadOverview } from "@/lib/hub/poczta/load";
import { listThreads } from "@/lib/hub/poczta/repository";
import { formatPhone, fullName, missingFields, type HubProfile } from "@/lib/hub/profile";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import { warsawToday } from "@/lib/hub/tasks";
import { listBoardTasks } from "@/lib/hub/tasks-repository";
import { TODAY_SCOPE_COOKIE, waitingMail } from "@/lib/hub/today";
import pl from "@/messages/pl.json";
import "./zadania/zadania.css";
import "./dzis.css";

export const metadata: Metadata = { title: t("hub.nav.today") };

const dateText = (now: Date) =>
  new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Warsaw" }).format(now);

export default async function Page() {
  const { userId, organizationId, profile } = await requireHub();
  const db = getDb();
  const now = new Date();
  const [tasks, clients, team, { boxes }, letters, store] = await Promise.all([
    listBoardTasks(db, userId, organizationId),
    listClients(db, { userId, organizationId }),
    listTeam(db, userId, organizationId),
    loadOverview(),
    // Права на ящики те же, что в «Poczta»: запрос идёт от имени того, кто смотрит.
    listThreads(db, userId, organizationId, { folder: "odpowiedz", limit: 600 }),
    cookies(),
  ]);
  return (
    <>
      <TodayPage
        date={dateText(now)}
        greeting={t("hub.today.greeting", { name: profile.firstName || profile.email })}
        tasks={tasks}
        mail={{ mine: waitingMail(letters, boxes, "mine", profile), team: waitingMail(letters, boxes, "team", profile) }}
        clients={clients.filter((c) => !c.archived)}
        team={team}
        me={profile}
        boxes={boxes}
        mailOn={boxes.some((b) => b.provider !== "none" && b.provider !== "resend")}
        today={warsawToday(now)}
        now={now.toISOString()}
        scope={store.get(TODAY_SCOPE_COOKIE)?.value === "team" ? "team" : "mine"}
        copy={{
          today: pl.hub.today,
          tasks: pl.hub.tasks,
          clients: pl.hub.clients,
          mail: { row: pl.hub.mail.row, thread: pl.hub.mail.thread },
          ui: pl.hub.ui,
        }}
        aside={<Aside me={profile} team={team} />}
      />
      <AutoRefresh />
    </>
  );
}

function Aside({ me, team }: { me: HubProfile; team: HubProfile[] }) {
  const missing = missingFields(me);
  const joined = new Set(team.map((p) => p.email));
  const waiting = hubEmails(process.env.HUB_EMAILS).filter((e) => !joined.has(e));
  const contact = "grid size-9 flex-none place-items-center rounded-full text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink max-md:size-11";
  return (
    <>
      {missing.length > 0 && (
        <section className="hub-card flex items-center gap-3 py-3 pr-3 pl-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{t("hub.today.profileTitle")}</h2>
            <p className="mt-0.5 text-[13px] text-ink-soft">
              {t("hub.today.profileMissing", { fields: missing.map((k) => t(`hub.profile.fields.${k}`)).join(", ") })}
            </p>
          </div>
          <Link href="/profil" className="hub-btn">
            {t("hub.today.profileCta")}
          </Link>
        </section>
      )}
      <section className="hub-card dz-block" aria-labelledby="team">
        <h2 id="team" className="hub-h px-4 pt-3.5 pb-1.5 text-[16px]">
          {t("hub.today.team")}
        </h2>
        <ul>
          {team.map((p) => {
            const name = fullName(p) || p.email;
            return (
              <li key={p.userId} className="flex min-h-[52px] items-center gap-3 pr-2 pl-4">
                <Avatar profile={p} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{name}</span>
                    {p.userId === me.userId && <span className="text-[13px] font-normal text-ink-faint">{t("hub.today.you")}</span>}
                  </p>
                  {p.title && <p className="truncate text-[13px] text-ink-faint">{p.title}</p>}
                </div>
                {p.userId !== me.userId && (
                  <div className="flex flex-none">
                    {p.phone && (
                      <a href={`tel:${p.phone}`} title={formatPhone(p.phone)} aria-label={t("hub.today.call", { name })} className={contact}>
                        <Phone size={16} strokeWidth={1.75} />
                      </a>
                    )}
                    <a href={`mailto:${p.email}`} title={p.email} aria-label={t("hub.today.write", { name })} className={contact}>
                      <Mail size={16} strokeWidth={1.75} />
                    </a>
                  </div>
                )}
              </li>
            );
          })}
          {waiting.map((email) => (
            <li key={email} className="flex min-h-[52px] items-center gap-3 px-4">
              <span aria-hidden className="grid size-[30px] flex-none place-items-center rounded-full border border-dashed border-line-strong text-ink-faint">
                <UserRound size={15} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-ink-soft">{email}</p>
                <p className="text-[13px] text-ink-faint">{t("hub.today.waiting")}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
