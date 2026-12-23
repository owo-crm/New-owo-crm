import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/repository";
import { HUB_COOKIE, canSignIn, hubEmails } from "./access";
import { hubOrganizationId } from "./codes";
import type { HubProfile } from "./profile";
import { getProfile } from "./repository";

export type HubContext = { userId: string; organizationId: string; profile: HubProfile };

/**
 * Кто вошёл в Hub: cookie hub_session → сессия в базе → участник фирмы Hub с профилем,
 * чей адрес всё ещё в списке доступа.
 * cache(): в одном запросе база спрашивается один раз.
 */
export const getHubContext = cache(async (): Promise<HubContext | null> => {
  const token = (await cookies()).get(HUB_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const user = await getSessionUser(db, token);
  if (!user) return null;
  const organizationId = await hubOrganizationId(db);
  const profile = await getProfile(db, user.id, organizationId);
  // Убрали адрес из HUB_EMAILS → доступ пропадает сразу, даже с открытой сессией.
  if (!profile || !canSignIn(profile.email, hubEmails(process.env.HUB_EMAILS))) return null;
  return { userId: user.id, organizationId, profile };
});

export async function requireHub() {
  const ctx = await getHubContext();
  if (!ctx) redirect("/logowanie");
  return ctx;
}
