import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { requireOrganization } from "@/lib/auth/session";
import { getProperties } from "@/lib/realestate/queries";
import { CabHead, cabPanel } from "@/components/cabinet/head";
import { EmptyState } from "@/components/app-shell/page";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { plForm, plMoney } from "@/lib/format";

export const metadata: Metadata = { title: t("props.title") };

export default async function Page({ searchParams }: PageProps<"/nieruchomosci">) {
  const { organization } = await requireOrganization();
  if (organization.industryPreset !== "real-estate") notFound();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const rows = await getProperties(q);
  return (
    <>
      <CabHead
        title={t("props.title")}
        subtitle={t("props.sub", {
          count: rows.length,
          noun: plForm(rows.length, "obiekt", "obiekty", "obiektów"),
        })}
        aside={
          <Link href="/nieruchomosci/nowy" className={buttonVariants({ size: "lg" })}>
            <Plus className="size-4" />
            {t("props.add")}
          </Link>
        }
      />
      <form className="mb-4">
        <input
          name="q"
          defaultValue={q}
          placeholder={t("props.search")}
          className="border-line-strong bg-surface h-10 w-full rounded-lg border px-3 text-[14px] sm:max-w-sm"
        />
      </form>
      {rows.length === 0 ? (
        <EmptyState icon={Building2} title={t("props.empty")} text={t("props.emptyHint")} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => (
            <li key={p.id}>
              <Link
                href={`/nieruchomosci/${p.id}`}
                className={`${cabPanel} hover:bg-surface-2 grid gap-2 p-4 transition-colors`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[16px] leading-snug font-semibold break-words">{p.title}</h2>
                  <span
                    className={
                      p.publication_status === "published"
                        ? "text-ok shrink-0 text-[12px] font-semibold"
                        : "text-ink-faint shrink-0 text-[12px] font-semibold"
                    }
                  >
                    {t(p.publication_status === "published" ? "props.onSite" : "props.notOnSite")}
                  </span>
                </div>
                <p className="text-ink-soft text-[13.5px]">
                  {[p.city, p.district].filter(Boolean).join(" · ") || "—"}
                </p>
                <p className="text-[15px] font-semibold">
                  {p.price_grosze ? plMoney(Number(p.price_grosze)) : t("props.noPrice")}
                </p>
                <p className="text-ink-faint text-[12.5px]">
                  {[
                    t(`props.type.${p.property_type as "apartment"}`),
                    p.area_m2 ? `${Number(p.area_m2)} m²` : null,
                    p.rooms ? t("props.rooms", { count: p.rooms }) : null,
                    t(`props.listing.${p.listing_status as "active"}`),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
