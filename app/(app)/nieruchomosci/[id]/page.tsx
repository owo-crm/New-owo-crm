import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganization } from "@/lib/auth/session";
import { getProperty } from "@/lib/realestate/queries";
import { CabHead } from "@/components/cabinet/head";
import { PropertyForm } from "@/components/realestate/property-form";
import { PropertyManage } from "@/components/realestate/property-manage";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("props.editTitle") };

export default async function Page({ params }: PageProps<"/nieruchomosci/[id]">) {
  const { organization } = await requireOrganization();
  const { id } = await params;
  if (organization.industryPreset !== "real-estate" || !z.uuid().safeParse(id).success) notFound();
  const property = await getProperty(id);
  if (!property) notFound();
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div>
        <Link href="/nieruchomosci" className="text-ink-soft mb-2 inline-block text-[13px]">
          ← {t("props.back")}
        </Link>
        <CabHead title={property.title as string} className="mb-0" />
      </div>
      <PropertyManage
        id={id}
        publication={property.publication_status}
        media={property.media}
        canPublish={organization.role === "owner" || organization.role === "admin"}
      />
      <PropertyForm id={id} values={property} />
    </div>
  );
}
