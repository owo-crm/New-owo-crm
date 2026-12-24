import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, asUser, type Database } from "@/lib/db/core";
import {
  MAX_ATTEMPTS,
  MAX_CODES_PER_HOUR,
  createLoginCode,
  hubOrganizationId,
  verifyLoginCode,
} from "@/lib/hub/codes";
import { readProfileAvatar, saveProfileAvatar } from "@/lib/avatars/repository";
import { listTeam, saveProfile } from "@/lib/hub/repository";

let pg: PGlite;
let db: Database;
let hubOrg: string;

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  hubOrg = await hubOrganizationId(db);
});
afterAll(() => pg.close());

const codeRow = async (email: string) =>
  (
    await pg.query<{ code_hash: string; used_at: string | null }>(
      "select code_hash, used_at from hub.login_codes where email = $1 order by created_at desc limit 1",
      [email],
    )
  ).rows[0];

describe("OWO Hub: вход по коду", () => {
  it("миграция создала фирму Hub", () => {
    expect(hubOrg).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("верный код: создаёт пользователя, участие и профиль; второй раз код не работает", async () => {
    const req = await createLoginCode(db, " Nikon@OWOads.com ", "123456");
    expect(req).toEqual({ status: "created", code: "123456" });
    const row = await codeRow("nikon@owoads.com");
    expect(row.code_hash).not.toContain("123456");

    const ok = await verifyLoginCode(db, "nikon@owoads.com", "123 456");
    expect(ok.status).toBe("ok");
    const userId = ok.status === "ok" ? ok.userId : "";
    const member = await pg.query("select role from public.memberships where organization_id=$1 and user_id=$2", [hubOrg, userId]);
    expect(member.rows).toEqual([{ role: "owner" }]);
    const team = await listTeam(db, userId, hubOrg);
    expect(team).toEqual([
      { userId, email: "nikon@owoads.com", firstName: "Nikon", lastName: "", title: "", phone: "", avatarVersion: null },
    ]);

    expect(await verifyLoginCode(db, "nikon@owoads.com", "123456")).toEqual({ status: "expired" });
  });

  it("повторный вход: тот же пользователь, профиль не затирается", async () => {
    const first = await verifyAfterCode("ivan@owoads.com", "111111");
    await saveProfile(db, first, hubOrg, { firstName: "Ivan", lastName: "Tarasiuk", title: "Founder", phone: "+48500100200" });
    const again = await verifyAfterCode("ivan@owoads.com", "222222");
    expect(again).toBe(first);
    const team = await listTeam(db, first, hubOrg);
    expect(team.find((p) => p.userId === first)?.lastName).toBe("Tarasiuk");
  });

  it("неверный код: считает попытки, после лимита код гаснет", async () => {
    await createLoginCode(db, "artem@owoads.com", "654321");
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      expect(await verifyLoginCode(db, "artem@owoads.com", "000000")).toEqual({
        status: "invalid",
        attemptsLeft: MAX_ATTEMPTS - i,
      });
    }
    expect(await verifyLoginCode(db, "artem@owoads.com", "000000")).toEqual({ status: "expired" });
    // Даже верный код после блокировки не пускает.
    expect(await verifyLoginCode(db, "artem@owoads.com", "654321")).toEqual({ status: "expired" });
  });

  it("новый код гасит прошлый; просроченный не пускает", async () => {
    await createLoginCode(db, "x@owoads.com", "100000");
    await createLoginCode(db, "x@owoads.com", "200000");
    expect((await verifyLoginCode(db, "x@owoads.com", "100000")).status).toBe("invalid");
    await pg.query("update hub.login_codes set expires_at = now() - interval '1 second' where email = 'x@owoads.com'");
    expect(await verifyLoginCode(db, "x@owoads.com", "200000")).toEqual({ status: "expired" });
  });

  it("не больше N кодов в час на адрес", async () => {
    for (let i = 0; i < MAX_CODES_PER_HOUR; i++) {
      expect((await createLoginCode(db, "limit@owoads.com")).status).toBe("created");
    }
    expect(await createLoginCode(db, "limit@owoads.com")).toEqual({ status: "too_many" });
  });

  it("коды входа недоступны роли authenticated", async () => {
    const userId = await verifyAfterCode("nikon@owoads.com", "333333");
    await expect(
      pgAsUser(pg, userId, () => pg.query("select * from hub.login_codes")),
    ).rejects.toThrow();
  });
});

describe("OWO Hub: профили и изоляция", () => {
  it("свой профиль сохраняется, чужой — нет", async () => {
    const nikon = await verifyAfterCode("nikon@owoads.com", "444444");
    const ivan = await verifyAfterCode("ivan@owoads.com", "555555");
    const saved = await saveProfile(db, nikon, hubOrg, { firstName: "Nikon", lastName: "K", title: "Ads", phone: "" });
    expect(saved?.lastName).toBe("K");
    // Попытка обновить чужой профиль: RLS не находит строку.
    const foreign = await asUser(db, nikon, (tx) =>
      tx.query("update hub.profiles set title = 'x' where user_id = $1 returning user_id", [ivan]),
    );
    expect(foreign.rows).toEqual([]);
    // Почту поменять нельзя (нет права на колонку).
    await expect(
      asUser(db, nikon, (tx) => tx.query("update hub.profiles set email = 'evil@x.pl' where user_id = $1", [nikon])),
    ).rejects.toThrow();
  });

  it("фото видит вся команда Hub, посторонний нет; удаление возвращает инициалы", async () => {
    const nikon = await verifyAfterCode("nikon@owoads.com", "666666");
    const ivan = await verifyAfterCode("ivan@owoads.com", "777777");
    const version = async () => (await listTeam(db, ivan, hubOrg)).find((p) => p.userId === nikon)?.avatarVersion;
    await saveProfileAvatar(db, nikon, { content: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), type: "image/jpeg" });
    expect(await version()).toBeGreaterThan(0);
    expect(await readProfileAvatar(db, ivan, nikon)).toMatchObject({ content_type: "image/jpeg" });
    // Сохранение анкеты не теряет фото.
    const saved = await saveProfile(db, nikon, hubOrg, { firstName: "Nikon", lastName: "", title: "", phone: "" });
    expect(saved?.avatarVersion).toBe(await version());

    const stranger = "00000000-0000-4000-8000-00000000b0b1";
    await createUser(pg, stranger, "Obcy 2");
    expect(await readProfileAvatar(db, stranger, nikon)).toBeNull();

    await saveProfileAvatar(db, nikon, null);
    expect(await version()).toBeNull();
  });

  it("участник другой фирмы не видит команду Hub", async () => {
    const outsider = "00000000-0000-4000-8000-00000000b0b0";
    await createUser(pg, outsider, "Obcy");
    const rows = await pgAsUser(pg, outsider, async () => (await pg.query("select * from hub.profiles")).rows);
    expect(rows).toEqual([]);
  });
});

describe("OWO Hub: админы платформы не получают доступ", () => {
  it("ни синхронизация при запуске, ни новая фирма не добавляют их в Hub", async () => {
    const admin = "00000000-0000-4000-8000-0000000ad111";
    await createUser(pg, admin, "Admin platformy");
    await pg.query("update auth.users set is_platform_admin = true where id = $1", [admin]);
    await pg.query("select public.sync_platform_admin_memberships()");
    await pg.query("insert into public.organizations (name, slug) values ('Klient', 'klient-hub-test')");
    const rows = (
      await pg.query<{ slug: string }>(
        `select o.slug from public.memberships m join public.organizations o on o.id = m.organization_id
          where m.user_id = $1 order by o.slug`,
        [admin],
      )
    ).rows.map((r) => r.slug);
    expect(rows).toContain("klient-hub-test");
    expect(rows).not.toContain("owo-hub");
    const visible = await pgAsUser(pg, admin, async () => (await pg.query("select * from hub.profiles")).rows);
    expect(visible).toEqual([]);
  });
});

async function verifyAfterCode(email: string, code: string) {
  await createLoginCode(db, email, code);
  const result = await verifyLoginCode(db, email, code);
  if (result.status !== "ok") throw new Error(`login failed: ${result.status}`);
  return result.userId;
}
