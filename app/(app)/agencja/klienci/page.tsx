import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { CabHead } from "@/components/cabinet/head";
import { getClientCards } from "@/lib/cabinet/queries";
import { requireAgency } from "@/lib/agency/repository";
import { warsawDay } from "@/lib/tasks/logic";
import { plDate, warsawToday } from "@/lib/format";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: t("nav.clients") };

const STATUS: Record<string, MessageKey> = {
  lead: "cab.statusLead",
  active: "cab.statusActive",
  paused: "cab.statusPaused",
  lost: "cab.statusLost",
};
const zl = (g: number) => `${Math.round(g / 100).toLocaleString("pl-PL")} zł`;

/** Klienci agencji: karty z abonamentem, otwartymi zadaniami i następnym krokiem (prototyp). */
export default async function ClientsPage({ searchParams }: PageProps<"/agencja/klienci">) {
  await requireAgency();
  const showLost = (await searchParams).utracone === "1";
  const clients = await getClientCards(showLost);
  const today = warsawToday();
  return (
    <>
      <CabHead
        title={t("cab.clientsTitle")}
        subtitle={t("cab.clientsSub", { count: clients.length })}
        aside={
          <Link href="/agencja/klienci/nowy" className={buttonVariants({ variant: "primary" })}>
            <Plus />
            {t("agency.newClient")}
          </Link>
        }
      />
      <p className="mb-4 text-[13px]">
        <Link
          href={showLost ? "/agencja/klienci" : "/agencja/klienci?utracone=1"}
          className="text-ink-soft underline"
        >
          {t(showLost ? "cab.hideLost" : "cab.showLost")}
        </Link>
      </p>
      {clients.length === 0 ? (
        <p className="text-ink-soft text-[14px]">{t("cab.noClients")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((c) => {
            const overdue = c.next_due ? warsawDay(c.next_due) < today : false;
            return (
              <li key={c.id}>
                <Link
                  href={c.lead_id ? `/leady/${c.lead_id}` : `/agencja/klienci/${c.id}`}
                  className="bg-surface border-line hover:border-line-strong block h-full rounded-[18px] border p-5 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-serif text-[21px] leading-tight font-medium">{c.name}</h2>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold",
                        c.status === "lead"
                          ? "bg-accent/10 text-accent"
                          : "bg-surface-2 text-ink-soft",
                      )}
                    >
                      {c.stage_label && c.status === "lead" ? c.stage_label : t(STATUS[c.status])}
                    </span>
                  </div>
                  {c.topic || c.city ? (
                    <p className="text-ink-soft text-[13px]">
                      {[c.topic, c.city].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {c.services.length ? (
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {c.services.map((s) => (
                        <span
                          key={s}
                          className="bg-surface-2 text-ink-soft rounded-md px-2 py-0.5 text-[11.5px] font-semibold"
                        >
                          {s}
                        </span>
                      ))}
                    </p>
                  ) : null}
                  <dl className="mt-3 text-[13.5px]">
                    <div className="border-line flex justify-between border-b py-2">
                      <dt className="text-ink-faint">{t("cab.orders")}</dt>
                      <dd className="font-semibold">
                        {c.orders_count > 0 ? `${c.orders_count} · ${zl(c.orders_total)}` : "—"}
                      </dd>
                    </div>
                    <div className="border-line flex justify-between border-b py-2">
                      <dt className="text-ink-faint">{t("cab.openTasks")}</dt>
                      <dd className="font-semibold">
                        {c.open_tasks}
                        {c.all_tasks > 0 ? (
                          <span className="text-ink-faint font-normal"> / {c.all_tasks}</span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>
                  {c.next_title && c.next_due ? (
                    <p
                      className={cn(
                        "mt-3 text-[12.5px]",
                        overdue ? "text-urgent" : "text-ink-soft",
                      )}
                    >
                      {t("cab.nextLabel")}: {c.next_title} · {plDate(warsawDay(c.next_due))}
                    </p>
                  ) : null}
                  {c.people.length ? (
                    <p className="mt-3 flex -space-x-1.5">
                      {c.people.map((n) => (
                        <Avatar key={n} name={n} size={24} className="ring-surface ring-2" />
                      ))}
                    </p>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
