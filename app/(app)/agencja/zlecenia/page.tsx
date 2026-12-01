import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { CabHead } from "@/components/cabinet/head";
import { buttonVariants } from "@/components/ui/button";
import { requireAgency } from "@/lib/agency/repository";
import { getOrderList } from "@/lib/cabinet/queries";
import { formatMoney } from "@/lib/finance/money";
import { addMonths, warsawToday } from "@/lib/format";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: t("nav.orders") };

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-surface-2 text-ink-soft",
  invoiced: "bg-accent/10 text-accent",
  paid: "bg-ok/15 text-ok",
  cancelled: "bg-surface-2 text-ink-faint line-through",
};

/** Zlecenia za miesiąc: lista z klientem, pozycjami, kwotą i statusem. */
export default async function OrdersPage({ searchParams }: PageProps<"/agencja/zlecenia">) {
  await requireAgency();
  const raw = (await searchParams).m;
  const month =
    typeof raw === "string" && /^\d{4}-\d{2}$/.test(raw)
      ? `${raw}-01`
      : `${warsawToday().slice(0, 7)}-01`;
  const orders = await getOrderList(month);
  const [y, m] = month.split("-").map(Number);
  const total = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((n, o) => n + o.amount_grosze, 0);
  const href = (iso: string) => `/agencja/zlecenia?m=${iso.slice(0, 7)}`;
  return (
    <>
      <CabHead
        title={t("nav.orders")}
        subtitle={t("cab.ordersSub", {
          month: `${t(`agency.months.${m}` as MessageKey)} ${y}`,
          total: formatMoney(total),
        })}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={href(addMonths(month, -1))}
              aria-label={t("calendar.prev")}
              className={buttonVariants({ variant: "secondary" })}
            >
              <ChevronLeft />
            </Link>
            <Link
              href={href(addMonths(month, 1))}
              aria-label={t("calendar.next")}
              className={buttonVariants({ variant: "secondary" })}
            >
              <ChevronRight />
            </Link>
            <Link href="/agencja/zlecenia/nowe" className={buttonVariants({ variant: "primary" })}>
              <Plus />
              {t("agency.form.titleNew")}
            </Link>
          </div>
        }
      />
      {orders.length === 0 ? (
        <p className="text-ink-soft text-[14px]">{t("cab.noOrdersMonth")}</p>
      ) : (
        <ul className="bg-surface border-line divide-line divide-y overflow-hidden rounded-[18px] border px-5">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/agencja/zlecenia/${o.id}`}
                className="grid items-center gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_8rem]"
              >
                <span className="min-w-0">
                  <b className="block truncate text-[14.5px]">{o.title}</b>
                  <span className="text-ink-faint block truncate text-[12.5px]">
                    {o.client_name} · {t(`agency.kind.${o.kind}` as MessageKey)}
                    {o.items > 1 ? ` · ${t("cab.itemsCount", { count: o.items })}` : ""}
                  </span>
                </span>
                <span
                  className={cn(
                    "w-fit rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold",
                    STATUS_STYLE[o.status],
                  )}
                >
                  {t(`agency.orderStatus.${o.status}` as MessageKey)}
                </span>
                <b className="text-right text-[14.5px] tabular-nums">
                  {formatMoney(o.amount_grosze)}
                </b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
