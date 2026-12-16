"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, one } from "@/lib/db";
import { timingSafeEqual } from "node:crypto";
import { DUMMY_HASH, verifyPassword } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/repository";
import { ORG_COOKIE, SESSION_COOKIE } from "@/lib/auth/session";

/**
 * Отдельный вход в CRM Адама (решение 069): логин и хэш пароля — в переменных окружения
 * CRM_ADMIN_LOGIN (по умолчанию «admin») и CRM_ADMIN_PASSWORD_HASH (scrypt).
 * Аккаунты старой CRM здесь не нужны: после проверки открывается сессия владельца фирмы Адама
 * (фирма — та, куда пишет форма сайта, по публичному ключу канала).
 */
const ADAM_INTAKE_KEY = process.env.CRM_INTAKE_KEY || "baf24db7-6075-4ef8-b1cc-586341f44fea";

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export type CrmLoginState = { error?: string; login?: string };

export async function crmAdminSignIn(_prev: CrmLoginState, form: FormData): Promise<CrmLoginState> {
  const login = String(form.get("login") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  // Hasło na Railway: hash scrypt (CRM_ADMIN_PASSWORD_HASH) albo zwykły tekst (CRM_ADMIN_PASSWORD
  // lub wklejony do *_HASH). Spacje/cudzysłowy z kopiowania są obcinane.
  const clean = (v?: string) => (v ?? "").trim().replace(/^["']|["']$/g, "");
  const hash = clean(process.env.CRM_ADMIN_PASSWORD_HASH);
  const plain = clean(process.env.CRM_ADMIN_PASSWORD) || (hash && !hash.startsWith("scrypt$") ? hash : "");
  const stored = hash.startsWith("scrypt$") ? hash : plain;
  const okLogin = login === (clean(process.env.CRM_ADMIN_LOGIN) || "admin").toLowerCase();
  // Hash sprawdzany zawsze (i z pustym), żeby czas odpowiedzi nie zdradzał loginu.
  const okHash = await verifyPassword(password, hash.startsWith("scrypt$") ? hash : DUMMY_HASH);
  const okPass = hash.startsWith("scrypt$") ? okHash : Boolean(plain) && safeEqual(password, plain);
  if (!stored || !okLogin || !okPass) {
    // Diagnostyka bez sekretów: która część nie pasuje (widoczne w logach Railway).
    console.warn("[crm-login] fail", JSON.stringify({ hasHashVar: Boolean(hash), hashIsScrypt: hash.startsWith("scrypt$"), hasPlainVar: Boolean(clean(process.env.CRM_ADMIN_PASSWORD)), loginVarSet: Boolean(clean(process.env.CRM_ADMIN_LOGIN)), okLogin, okPass }));
    if (!stored) return { error: "Hasło CRM nie jest ustawione na serwerze (CRM_ADMIN_PASSWORD).", login };
    return { error: okLogin ? "Nieprawidłowe hasło." : "Nieprawidłowy login.", login };
  }

  const db = getDb();
  const owner = await one<{ user_id: string; organization_id: string }>(
    db,
    `select m.user_id, m.organization_id from public.channels c
       join public.memberships m on m.organization_id = c.organization_id
      where c.public_key = $1
      order by (m.role = 'owner') desc, m.created_at limit 1`,
    [ADAM_INTAKE_KEY],
  );
  if (!owner) return { error: "Nie znaleziono firmy CRM." };
  const { token, expiresAt } = await createSession(db, owner.user_id, (await headers()).get("user-agent"));
  const jar = await cookies();
  const opts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: expiresAt };
  jar.set(SESSION_COOKIE, token, opts);
  jar.set(ORG_COOKIE, owner.organization_id, opts);
  redirect("/crm");
}
