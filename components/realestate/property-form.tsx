"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { cabPanel } from "@/components/cabinet/head";
import { saveProperty } from "@/lib/realestate/actions";
import { PROPERTY_FEATURES } from "@/lib/realestate/properties";
import { t } from "@/lib/i18n";

export type PropertyFormValues = {
  title?: string;
  slug?: string;
  property_type?: string;
  city?: string | null;
  district?: string | null;
  price_grosze?: string | null;
  area_m2?: string | null;
  rooms?: number | null;
  floor?: number | null;
  building_floors?: number | null;
  market_type?: string | null;
  build_year?: number | null;
  features?: string[];
  excerpt?: string | null;
  description?: string | null;
  public_address?: string | null;
  street_address_private?: string | null;
  address_visibility?: string;
  listing_status?: string;
};

const selectClass =
  "h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-[14px] text-ink";
const TYPES = ["apartment", "house", "land", "commercial", "other"] as const;
const LISTINGS = ["active", "reserved", "sold", "withdrawn"] as const;
const VIS = ["district_only", "full", "hidden"] as const;

function Select({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: [string, string][];
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-ink-soft text-[13px] font-medium">{label}</span>
      <select name={name} defaultValue={value} className={selectClass}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PropertyForm({ id, values }: { id?: string; values?: PropertyFormValues }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const v = values ?? {};
  const price = v.price_grosze ? String(Number(v.price_grosze) / 100) : "";
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => {
          setError(undefined);
          setSaved(false);
          const result = await saveProperty(id ?? null, data);
          if (result.id) {
            setErrors({});
            if (id) {
              setSaved(true);
              router.refresh();
            } else router.push(`/nieruchomosci/${result.id}`);
          } else {
            setError(result.error);
            setErrors(result.fields ?? {});
          }
        });
      }}
    >
      <section className={`${cabPanel} grid gap-4 p-4 sm:grid-cols-2 sm:p-5`}>
        <Field
          className="sm:col-span-2"
          name="title"
          label={t("props.f.title")}
          defaultValue={v.title}
          error={errors.title}
          disabled={pending}
          maxLength={160}
        />
        <Field
          name="slug"
          label={t("props.f.slug")}
          hint={t("props.f.slugHint")}
          defaultValue={v.slug}
          error={errors.slug}
          disabled={pending}
          autoCapitalize="none"
        />
        <Select
          name="property_type"
          label={t("props.f.type")}
          value={v.property_type ?? "apartment"}
          options={TYPES.map((k) => [k, t(`props.type.${k}`)])}
        />
        <Field
          name="city"
          label={t("props.f.city")}
          defaultValue={v.city ?? ""}
          disabled={pending}
        />
        <Field
          name="district"
          label={t("props.f.district")}
          defaultValue={v.district ?? ""}
          disabled={pending}
        />
        <Field
          name="price"
          label={t("props.f.price")}
          defaultValue={price}
          error={errors.price_grosze}
          inputMode="decimal"
          disabled={pending}
        />
        <Field
          name="area_m2"
          label={t("props.f.area")}
          defaultValue={v.area_m2 ?? ""}
          error={errors.area_m2}
          inputMode="decimal"
          disabled={pending}
        />
        <Field
          name="rooms"
          label={t("props.f.rooms")}
          defaultValue={v.rooms ?? ""}
          error={errors.rooms}
          inputMode="numeric"
          disabled={pending}
        />
        <Field
          name="floor"
          label={t("props.f.floor")}
          defaultValue={v.floor ?? ""}
          error={errors.floor}
          inputMode="numeric"
          disabled={pending}
        />
        <Field
          name="building_floors"
          label={t("props.f.buildingFloors")}
          defaultValue={v.building_floors ?? ""}
          error={errors.building_floors}
          inputMode="numeric"
          disabled={pending}
        />
        <Select
          name="market_type"
          label={t("props.f.market")}
          value={v.market_type ?? ""}
          options={[
            ["", t("props.market.none")],
            ["primary", t("props.market.primary")],
            ["secondary", t("props.market.secondary")],
          ]}
        />
        <Field
          name="build_year"
          label={t("props.f.buildYear")}
          defaultValue={v.build_year ?? ""}
          error={errors.build_year}
          inputMode="numeric"
          disabled={pending}
        />
        <Select
          name="listing_status"
          label={t("props.f.listing")}
          value={v.listing_status ?? "active"}
          options={LISTINGS.map((k) => [k, t(`props.listing.${k}`)])}
        />
      </section>

      <section className={`${cabPanel} grid gap-3 p-4 sm:p-5`}>
        <p className="text-ink-soft text-[13px] font-medium">{t("props.f.features")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PROPERTY_FEATURES.map((f) => (
            <label key={f} className="flex items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                name="features"
                value={f}
                defaultChecked={v.features?.includes(f)}
                disabled={pending}
                className="size-4"
              />
              {t(`props.feature.${f}`)}
            </label>
          ))}
        </div>
      </section>

      <section className={`${cabPanel} grid gap-4 p-4 sm:p-5`}>
        <label className="grid gap-1.5">
          <span className="text-ink-soft text-[13px] font-medium">{t("props.f.excerpt")}</span>
          <textarea
            name="excerpt"
            rows={2}
            maxLength={300}
            defaultValue={v.excerpt ?? ""}
            disabled={pending}
            className="border-line-strong bg-surface rounded-lg border p-3 text-[14px]"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-ink-soft text-[13px] font-medium">{t("props.f.description")}</span>
          <textarea
            name="description"
            rows={8}
            maxLength={20000}
            defaultValue={v.description ?? ""}
            disabled={pending}
            className="border-line-strong bg-surface rounded-lg border p-3 text-[14px]"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            name="address_visibility"
            label={t("props.f.addressVisibility")}
            value={v.address_visibility ?? "district_only"}
            options={VIS.map((k) => [k, t(`props.vis.${k}`)])}
          />
          <Field
            name="public_address"
            label={t("props.f.address")}
            defaultValue={v.public_address ?? ""}
            disabled={pending}
          />
          <Field
            className="sm:col-span-2"
            name="street_address_private"
            label={t("props.f.addressPrivate")}
            defaultValue={v.street_address_private ?? ""}
            disabled={pending}
          />
        </div>
      </section>

      {error ? (
        <p role="alert" className="text-urgent text-[14px]">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-ok text-[14px]">
          {t("props.saved")}
        </p>
      ) : null}
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="w-full sm:w-auto sm:justify-self-start"
      >
        {t(pending ? "props.saving" : id ? "props.save" : "props.createBtn")}
      </Button>
    </form>
  );
}
