"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withOrg } from "@/lib/db/user";
import { sqlState } from "@/lib/db";
import { objectStorage } from "@/lib/platform/files/service";
import { t } from "@/lib/i18n";
import {
  PROPERTY_FEATURES,
  PhotoError,
  addPropertyPhoto,
  archiveProperty,
  createProperty,
  detachPhoto,
  propertyInput,
  reorderPhotos,
  setPublication,
  updateProperty,
} from "./properties";

export type PropertyActionResult = { error?: string; id?: string; fields?: Record<string, string> };

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "")
    .replace(/\s/g, "")
    .replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

/** Slug z nazwy: małe litery, bez polskich znaków, myślniki. */
function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function parseForm(data: FormData) {
  const price = num(data.get("price"));
  const market = str(data.get("market_type"));
  const raw = {
    title: str(data.get("title")),
    slug: str(data.get("slug")) || slugify(str(data.get("title"))),
    property_type: str(data.get("property_type")) || "apartment",
    city: str(data.get("city")),
    district: str(data.get("district")),
    price_grosze: price === null ? null : Number.isNaN(price) ? NaN : Math.round(price * 100),
    area_m2: num(data.get("area_m2")),
    rooms: num(data.get("rooms")),
    floor: num(data.get("floor")),
    building_floors: num(data.get("building_floors")),
    market_type: market === "primary" || market === "secondary" ? market : null,
    build_year: num(data.get("build_year")),
    features: data
      .getAll("features")
      .filter((f): f is string => typeof f === "string" && PROPERTY_FEATURES.some((p) => p === f)),
    excerpt: str(data.get("excerpt")),
    description: str(data.get("description")),
    public_address: str(data.get("public_address")),
    street_address_private: str(data.get("street_address_private")),
    address_visibility: str(data.get("address_visibility")) || "district_only",
    listing_status: str(data.get("listing_status")) || "active",
  };
  return propertyInput.safeParse(raw);
}

function fieldErrors(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[String(issue.path[0] ?? "form")] = t("props.invalid");
  return fields;
}

function refresh(id?: string) {
  revalidatePath("/nieruchomosci");
  if (id) revalidatePath(`/nieruchomosci/${id}`);
}

export async function saveProperty(
  id: string | null,
  data: FormData,
): Promise<PropertyActionResult> {
  if (id !== null && !z.uuid().safeParse(id).success) return { error: t("props.saveError") };
  const parsed = parseForm(data);
  if (!parsed.success) return { error: t("props.invalid"), fields: fieldErrors(parsed.error) };
  try {
    const savedId = await withOrg(async (tx, { organization, user }) => {
      if (id) {
        await updateProperty(tx, organization.id, user.id, id, parsed.data);
        return id;
      }
      return createProperty(tx, organization.id, user.id, parsed.data);
    });
    refresh(savedId);
    return { id: savedId };
  } catch (error) {
    if (sqlState(error) === "23505")
      return { error: t("props.slugTaken"), fields: { slug: t("props.slugTaken") } };
    return { error: t("props.saveError") };
  }
}

export async function changePublication(
  id: string,
  status: "draft" | "published" | "unpublished",
): Promise<PropertyActionResult> {
  if (!z.uuid().safeParse(id).success) return { error: t("props.saveError") };
  try {
    await withOrg((tx, { organization }) => setPublication(tx, organization.id, id, status));
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("cover required")) return { error: t("props.needCover") };
    if (sqlState(error) === "42501") return { error: t("props.publishOnlyOwner") };
    return { error: t("props.saveError") };
  }
  refresh(id);
  return { id };
}

export async function archive(id: string): Promise<PropertyActionResult> {
  if (!z.uuid().safeParse(id).success) return { error: t("props.saveError") };
  try {
    await withOrg((tx, { organization }) => archiveProperty(tx, organization.id, id));
  } catch (error) {
    if (sqlState(error) === "42501") return { error: t("props.publishOnlyOwner") };
    return { error: t("props.saveError") };
  }
  refresh();
  return {};
}

export async function uploadPhotos(id: string, data: FormData): Promise<PropertyActionResult> {
  if (!z.uuid().safeParse(id).success) return { error: t("props.photoError") };
  const files = data.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length || files.length > 20) return { error: t("props.photoBad") };
  const storage = objectStorage();
  if (!storage) return { error: t("props.photoNoStorage") };
  try {
    await withOrg(async (tx, { organization }) => {
      for (const file of files)
        await addPropertyPhoto(tx, storage, organization.id, id, {
          filename: file.name,
          bytes: new Uint8Array(await file.arrayBuffer()),
        });
    });
  } catch (error) {
    if (error instanceof PhotoError)
      return {
        error: t(
          error.message === "storage_not_configured" ? "props.photoNoStorage" : "props.photoBad",
        ),
      };
    return { error: t("props.photoError") };
  }
  refresh(id);
  return { id };
}

export async function setCover(id: string, mediaId: string): Promise<PropertyActionResult> {
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(mediaId).success)
    return { error: t("props.saveError") };
  try {
    await withOrg((tx, { organization }) => reorderPhotos(tx, organization.id, id, [], mediaId));
  } catch {
    return { error: t("props.saveError") };
  }
  refresh(id);
  return { id };
}

export async function removePhoto(id: string, mediaId: string): Promise<PropertyActionResult> {
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(mediaId).success)
    return { error: t("props.saveError") };
  try {
    await withOrg((tx, { organization }) => detachPhoto(tx, organization.id, mediaId));
  } catch {
    return { error: t("props.saveError") };
  }
  refresh(id);
  return { id };
}
