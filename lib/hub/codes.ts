import { randomInt, timingSafeEqual } from "node:crypto";
import { one, type Database, type Queryable } from "../db/core.ts";
import { sha256 } from "../auth/crypto.ts";
import { HUB_SLUG, firstNameFromEmail, normalizeEmail } from "./access.ts";

/**
 * Вход в Hub по коду из письма (без паролей). Логика без Next.js — тестируется на PGlite.
 * Код живёт 10 минут, 5 неверных попыток гасят его, не больше 5 кодов в час на адрес.
 * В базе только хэш кода.
 */
export const CODE_TTL_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const MAX_CODES_PER_HOUR = 5;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const codeHash = (email: string, code: string) => sha256(`hub:${email}:${code}`);

export async function hubOrganizationId(q: Queryable) {
  const row = await one<{ id: string }>(q, "select id from public.organizations where slug = $1", [
    HUB_SLUG,
  ]);
  if (!row) throw new Error("hub_organization_missing");
  return row.id;
}

export type CodeRequest = { status: "created"; code: string } | { status: "too_many" };

/** Новый код для адреса (проверку списка доступа делает вызывающий). Прошлые коды гаснут. */
export async function createLoginCode(
  db: Database,
  rawEmail: string,
  code: string = newCode(),
): Promise<CodeRequest> {
  const email = normalizeEmail(rawEmail);
  return db.transaction(async (tx) => {
    const org = await hubOrganizationId(tx);
    const recent = await one<{ n: number }>(
      tx,
      `select count(*)::int as n from hub.login_codes
        where organization_id = $1 and email = $2 and created_at > now() - interval '1 hour'`,
      [org, email],
    );
    if ((recent?.n ?? 0) >= MAX_CODES_PER_HOUR) return { status: "too_many" as const };
    await tx.query(
      "update hub.login_codes set used_at = now() where organization_id = $1 and email = $2 and used_at is null",
      [org, email],
    );
    await tx.query(
      `insert into hub.login_codes (organization_id, email, code_hash, expires_at)
       values ($1, $2, $3, now() + make_interval(mins => $4::int))`,
      [org, email, codeHash(email, code), CODE_TTL_MINUTES],
    );
    return { status: "created" as const, code };
  });
}

export type CodeCheck =
  | { status: "ok"; userId: string }
  | { status: "invalid"; attemptsLeft: number }
  | { status: "expired" };

const sameHash = (a: string, b: string) => {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Проверяет код. Верный → пользователь и участие в фирме Hub создаются при первом входе. */
export async function verifyLoginCode(db: Database, rawEmail: string, rawCode: string): Promise<CodeCheck> {
  const email = normalizeEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  return db.transaction(async (tx) => {
    const org = await hubOrganizationId(tx);
    const row = await one<{ id: string; code_hash: string; attempts: number }>(
      tx,
      `select id, code_hash, attempts from hub.login_codes
        where organization_id = $1 and email = $2 and used_at is null and expires_at > now()
        order by created_at desc limit 1 for update`,
      [org, email],
    );
    if (!row) return { status: "expired" as const };
    if (code.length !== 6 || !sameHash(row.code_hash, codeHash(email, code))) {
      const attempts = row.attempts + 1;
      const locked = attempts >= MAX_ATTEMPTS;
      await tx.query(
        `update hub.login_codes set attempts = $2::int,
                used_at = case when $3::boolean then now() else null end where id = $1`,
        [row.id, attempts, locked],
      );
      return locked
        ? { status: "expired" as const }
        : { status: "invalid" as const, attemptsLeft: MAX_ATTEMPTS - attempts };
    }
    await tx.query("update hub.login_codes set used_at = now() where id = $1", [row.id]);
    return { status: "ok" as const, userId: await ensureMember(tx, org, email) };
  });
}

async function ensureMember(tx: Queryable, org: string, email: string) {
  const firstName = firstNameFromEmail(email);
  const existing = await one<{ id: string }>(tx, "select id from auth.users where email = $1", [email]);
  // Пароля у участника Hub нет: '!' не совпадает ни с одним хэшем, вход только по коду.
  const user =
    existing ??
    (await one<{ id: string }>(
      tx,
      `insert into auth.users (email, password_hash, raw_user_meta_data) values ($1, '!', $2) returning id`,
      [email, { full_name: firstName }],
    ));
  const userId = user!.id;
  await tx.query(
    `insert into public.memberships (organization_id, user_id, role) values ($1, $2, 'owner')
     on conflict (organization_id, user_id) do nothing`,
    [org, userId],
  );
  await tx.query(
    `insert into hub.profiles (organization_id, user_id, email, first_name) values ($1, $2, $3, $4)
     on conflict (organization_id, user_id) do nothing`,
    [org, userId, email, firstName],
  );
  await tx.query("update auth.users set last_sign_in_at = now() where id = $1", [userId]);
  return userId;
}
