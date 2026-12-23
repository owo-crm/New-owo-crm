"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { deleteSession } from "./repository";
import { ORG_COOKIE, SESSION_COOKIE } from "./session";

/** Выход из CRM Адама: удаляем сессию в базе и cookie. */
export async function signOut() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(getDb(), token);
  store.delete(SESSION_COOKIE);
  store.delete(ORG_COOKIE);
  redirect("/crm/logowanie");
}
