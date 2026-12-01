"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Link2, Plus, Wallet, X } from "lucide-react";
import { AddAccountForm, ManualSpendForm } from "@/components/ads/forms";
import { LeadFab } from "@/components/tasks/fab";
import type { Person } from "@/components/tasks/task-item";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = {
  team: Person[];
  leads: { id: string; name: string }[];
  currentUserId: string;
  canEditAds: boolean;
  month: string;
};

/**
 * Круглая «+» зависит от вкладки: в Leady/Klienci/Pulpit/Kalendarz — действия по клиенту,
 * в Reklama — подключение konta reklamowego и wydatki ręczne, в Poczta её нет.
 */
export function CabinetFab({ team, leads, currentUserId, canEditAds, month }: Props) {
  const path = usePathname();
  if (path.startsWith("/poczta")) return null;
  if (path.startsWith("/reklama")) return canEditAds ? <AdsFab month={month} /> : null;
  return <LeadFab team={team} leads={leads} currentUserId={currentUserId} />;
}

function AdsFab({ month }: { month: string }) {
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<"account" | "spend" | null>(null);
  const items = [
    { key: "account" as const, icon: Link2, label: t("cab.adsFab.account") },
    { key: "spend" as const, icon: Wallet, label: t("cab.adsFab.spend") },
  ];
  return (
    <>
      <div className="fixed right-4 bottom-20 z-30 flex flex-col items-end gap-2 lg:right-8 lg:bottom-8">
        {menu ? (
          <ul
            role="menu"
            className="bg-surface border-line grid min-w-60 gap-0.5 rounded-xl border p-1.5 shadow-[var(--shadow-pop)]"
          >
            {items.map(({ key, icon: Icon, label }) => (
              <li key={key} role="none">
                <button
                  role="menuitem"
                  type="button"
                  className="hover:bg-surface-2 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px]"
                  onClick={() => {
                    setMenu(false);
                    setForm(key);
                  }}
                >
                  <Icon className="text-ink-soft size-4" aria-hidden />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button
          type="button"
          aria-label={t("cab.adsFab.open")}
          aria-expanded={menu}
          onClick={() => setMenu((m) => !m)}
          className="bg-accent text-accent-ink grid size-14 place-items-center rounded-full shadow-[var(--shadow-pop)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          <Plus
            className={cn("size-6 transition-transform duration-150", menu && "rotate-45")}
            aria-hidden
          />
        </button>
      </div>
      {form ? (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
          onClick={() => setForm(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={form === "account" ? t("cab.adsFab.account") : t("cab.adsFab.spend")}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface grid max-h-[90dvh] w-full max-w-md gap-3 overflow-auto rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
          >
            <div className="flex items-center">
              <h2 className="flex-1 font-serif text-[20px] font-semibold">
                {form === "account" ? t("cab.adsFab.account") : t("cab.adsFab.spend")}
              </h2>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => setForm(null)}
                className="hover:bg-surface-2 grid size-8 place-items-center rounded-lg"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            {form === "account" ? (
              <>
                <p className="text-ink-soft text-[13px]">{t("ads.accountsHint")}</p>
                <AddAccountForm />
              </>
            ) : (
              <>
                <p className="text-ink-soft text-[13px]">{t("ads.manualHint")}</p>
                <ManualSpendForm month={month} />
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
