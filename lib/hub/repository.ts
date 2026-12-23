import { asUser, type Database } from "../db/core.ts";
import type { HubProfile, ProfileInput } from "./profile.ts";

/** Запросы к профилям Hub (только сервер, через RLS от имени пользователя). */
const SELECT = `select user_id as "userId", email, first_name as "firstName", last_name as "lastName",
                       title, phone from hub.profiles`;

/** Вся команда Hub (RLS: только участники фирмы Hub). Порядок: кто раньше вошёл. */
export function listTeam(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubProfile>(
      `${SELECT} where organization_id = $1 order by created_at, email`,
      [organizationId],
    );
    return rows;
  });
}

/** Сохраняет свой профиль. RLS не даст поменять чужой, даже если подменить id. */
export function saveProfile(db: Database, userId: string, organizationId: string, input: ProfileInput) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubProfile>(
      `update hub.profiles set first_name = $3, last_name = $4, title = $5, phone = $6
        where organization_id = $1 and user_id = $2
        returning user_id as "userId", email, first_name as "firstName", last_name as "lastName", title, phone`,
      [organizationId, userId, input.firstName, input.lastName, input.title, input.phone],
    );
    return rows[0] ?? null;
  });
}

/** Свой профиль (null: человек не участник Hub). */
export function getProfile(db: Database, userId: string, organizationId: string) {
  return asUser(db, userId, async (tx) => {
    const { rows } = await tx.query<HubProfile>(`${SELECT} where organization_id = $1 and user_id = $2`, [
      organizationId,
      userId,
    ]);
    return rows[0] ?? null;
  });
}
