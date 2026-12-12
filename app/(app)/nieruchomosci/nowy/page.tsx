import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireOrganization } from "@/lib/auth/session";
import { CabHead } from "@/components/cabinet/head";
import { PropertyForm } from "@/components/realestate/property-form";
import Link from "next/link";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("props.newTitle") };

export default async function Page() {
  const { organization } = await requireOrganization();
  if (organization.industryPreset !== "real-estate") notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/nieruchomosci" className="text-ink-soft mb-2 inline-block text-[13px]">
        ← {t("props.back")}
      </Link>
      <CabHead title={t("props.newTitle")} />
      <PropertyForm />
    </div>
  );
}
