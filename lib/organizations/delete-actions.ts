"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ORG_COOKIE, requireUser } from "@/lib/auth/session";
import { asUser, getDb, sqlState } from "@/lib/db";
import { t } from "@/lib/i18n";

/**
 * Usunięcie kabinetu (organizacji) razem ze wszystkimi danymi. Nieodwracalne.
 * Wymaga wpisania dokładnej nazwy kabinetu; uprawnienia sprawdza baza (właściciel albo admin platformy).
 */
export async function deleteCabinetAction(
  orgId: string,
  confirmName: string,
): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(orgId).success) return { error: t("cab.cabinetDelete.invalid") };
  const user = await requireUser();
  let current: string | undefined;
  try {
    const name = await asUser(getDb(), user.id, async (tx) => {
      const { rows } = await tx.query<{ name: string }>(
        "select name from public.organizations where id = $1",
        [orgId],
      );
      return rows[0]?.name;
    });
    if (!name) return { error: t("cab.cabinetDelete.invalid") };
    if (confirmName.trim() !== name) return { error: t("cab.cabinetDelete.nameMismatch") };
    await asUser(getDb(), user.id, (tx) =>
      tx.query("select public.delete_organization_cabinet($1)", [orgId]),
    );
    current = (await cookies()).get(ORG_COOKIE)?.value;
  } catch (error) {
    return {
      error: t(sqlState(error) === "42501" ? "cab.cabinetDelete.forbidden" : "common.unknownError"),
    };
  }
  if (current === orgId) (await cookies()).delete(ORG_COOKIE);
  revalidatePath("/", "layout");
  redirect("/dzisiaj");
}
