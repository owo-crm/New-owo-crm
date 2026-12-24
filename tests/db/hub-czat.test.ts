import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser as pgAsUser, createTestDb, createUser } from "./harness";
import { TYPE_PARSERS, type Database } from "@/lib/db/core";
import { createLoginCode, hubOrganizationId, verifyLoginCode } from "@/lib/hub/codes";
import {
  clientChannel, createChannel, editMessage, getFile, getMessage, getThread, linkTask, listChannels, listMessages, markRead, openDirect, saveFile,
  searchMessages, sendMessage, setDeleted, setReaction, updateChannel,
} from "@/lib/hub/czat/repository";
import { createTask, getTask } from "@/lib/hub/tasks-repository";

const OUTSIDER = "00000000-0000-4000-8000-00000000d009";
let pg: PGlite;
let db: Database;
let org: string;
let ivan: { userId: string; organizationId: string };
let nikon: typeof ivan;
let artem: typeof ivan;
let general: string;
const signals: Array<Record<string, unknown>> = [];

const login = async (email: string) => {
  await createLoginCode(db, email, "123456");
  const r = await verifyLoginCode(db, email, "123456");
  if (r.status !== "ok") throw new Error(r.status);
  return { userId: r.userId, organizationId: org };
};
const say = (who: typeof ivan, channelId: string, body: string, extra: { parentId?: string; fileIds?: string[] } = {}) =>
  sendMessage(db, who, { id: randomUUID(), channelId, body, parentId: extra.parentId ?? null, fileIds: extra.fileIds ?? [] });
const channel = async (who: typeof ivan, id: string) => (await listChannels(db, who)).find((c) => c.id === id);

beforeAll(async () => {
  pg = await createTestDb();
  const parsers = Object.fromEntries(Object.entries(TYPE_PARSERS).map(([k, v]) => [Number(k), v]));
  const wrap = (q: { query: PGlite["query"]; exec: PGlite["exec"] }) => ({
    query: (sql: string, params?: unknown[]) => q.query(sql, params, { parsers }) as never,
    exec: (sql: string) => q.exec(sql),
  });
  db = { ...wrap(pg), transaction: (fn) => pg.transaction((tx) => fn(wrap(tx as never))) };
  org = await hubOrganizationId(db);
  ivan = await login("ivan@owoads.com");
  nikon = await login("nikon@owoads.com");
  artem = await login("artem@owoads.com");
  await createUser(pg, OUTSIDER);
  await pg.listen("hub_chat", (payload) => void signals.push(JSON.parse(payload)));
  general = (await listChannels(db, ivan)).find((c) => c.name === "ogólny")!.id;
});
afterAll(() => pg.close());

describe("Czat Hub: каналы", () => {
  it("общие каналы есть сразу, канал клиента появляется вместе с клиентом и берёт его имя", async () => {
    expect((await listChannels(db, ivan)).map((c) => c.name)).toEqual(["ogólny", "sprzedaż"]);
    const { rows } = await pg.query<{ id: string }>("insert into hub.clients (organization_id, name) values ($1, 'Barowo') returning id", [org]);
    const id = await clientChannel(db, ivan, rows[0].id);
    await pg.query("update hub.clients set name = 'Barowo Bar' where id = $1", [rows[0].id]);
    expect(await channel(ivan, id!)).toMatchObject({ kind: "client", name: "Barowo Bar", clientId: rows[0].id, unread: 0, last: null });
    // Архивный клиент уходит из списка, но непрочитанное не теряется.
    await say(nikon, id!, "Ostatnia sprawa");
    await pg.query("update hub.clients set archived_at = now() where id = $1", [rows[0].id]);
    expect(await channel(ivan, id!)).toMatchObject({ unread: 1 });
    await markRead(db, ivan, id!);
    expect(await channel(ivan, id!)).toBeUndefined();
  });

  it("создать, переименовать, скрыть; занятое имя второго канала не создаёт", async () => {
    const id = await createChannel(db, ivan, "pomysły");
    expect(await createChannel(db, nikon, "Pomysły")).toBe(id);
    expect(await updateChannel(db, nikon, id, { name: "ogólny" })).toBe("taken");
    expect(await updateChannel(db, nikon, id, { name: "idee" })).toBe("ok");
    expect(await updateChannel(db, nikon, id, { archived: true })).toBe("ok");
    expect(await channel(ivan, id)).toBeUndefined();
    expect(await createChannel(db, ivan, "idee")).toBe(id);
    expect(await channel(ivan, id)).toMatchObject({ name: "idee" });
  });

  it("личный канал один на двоих, третий его не видит ни одним запросом", async () => {
    const id = (await openDirect(db, ivan, nikon.userId))!;
    expect(await openDirect(db, nikon, ivan.userId)).toBe(id);
    expect(await openDirect(db, ivan, ivan.userId)).toBeNull();
    expect(await openDirect(db, ivan, OUTSIDER)).toBeNull();
    const file = (await saveFile(db, ivan, { name: "a.txt", mime: "text/plain", content: Buffer.from("x") }))!;
    signals.length = 0;
    const m = (await say(ivan, id, "Tajne słowo", { fileIds: [file.id] }))!;
    expect(signals).toEqual([
      { org, kind: "message", channel: id, message: m.id, parent: null, to: [ivan.userId, nikon.userId].sort() },
    ]);
    expect(await channel(nikon, id)).toMatchObject({ kind: "direct", personId: ivan.userId, unread: 1, mentions: 1 });
    expect(await channel(ivan, id)).toMatchObject({ personId: nikon.userId, unread: 0 });

    expect(await channel(artem, id)).toBeUndefined();
    expect(await getMessage(db, artem, m.id)).toBeNull();
    expect(await getThread(db, artem, m.id)).toBeNull();
    expect((await listMessages(db, artem, id)).items).toEqual([]);
    expect(await searchMessages(db, artem, "tajne")).toEqual([]);
    expect(await searchMessages(db, nikon, "TAJNE SLOWO")).toHaveLength(1);
    expect(await getFile(db, artem, file.id)).toBeNull();
    expect((await getFile(db, nikon, file.id))?.name).toBe("a.txt");
    await expect(say(artem, id, "Jestem tu")).rejects.toThrow();
    await expect(setReaction(db, artem, m.id, "👍", true)).rejects.toThrow();
    await expect(markRead(db, artem, id)).resolves.toBeUndefined();
  });

  it("чужой человек не видит ничего", async () => {
    await pgAsUser(pg, OUTSIDER, async () => {
      for (const table of ["chat_channels", "chat_messages", "chat_files", "chat_reactions", "chat_reads", "chat_tasks"]) {
        expect((await pg.query(`select 1 from hub.${table}`)).rows).toEqual([]);
      }
    });
  });
});

describe("Czat Hub: сообщения", () => {
  it("упоминания, непрочитанное, повтор с тем же id", async () => {
    await markRead(db, nikon, general);
    const id = randomUUID();
    const input = { id, channelId: general, parentId: null, body: `<@${nikon.userId}> zobacz`, fileIds: [] };
    await sendMessage(db, ivan, input);
    await sendMessage(db, ivan, input);
    await say(ivan, general, "Bez wzmianki");
    expect(await channel(nikon, general)).toMatchObject({ unread: 2, mentions: 1, last: { body: "Bez wzmianki", authorId: ivan.userId, files: 0 } });
    expect(await channel(ivan, general)).toMatchObject({ unread: 0 });
    await markRead(db, nikon, general);
    expect(await channel(nikon, general)).toMatchObject({ unread: 0, mentions: 0 });
    await say(artem, general, "<@all> spotkanie");
    expect(await channel(nikon, general)).toMatchObject({ unread: 1, mentions: 1 });
  });

  it("листает назад, вперёд и вокруг сообщения", async () => {
    const id = await createChannel(db, ivan, "historia");
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push((await say(ivan, id, `m${i}`))!.id);
    const texts = (p: { items: { body: string }[] }) => p.items.map((m) => m.body);
    const last = await listMessages(db, nikon, id, {}, 3);
    expect(texts(last)).toEqual(["m4", "m5", "m6"]);
    expect(last).toMatchObject({ before: true, after: false });
    const older = await listMessages(db, nikon, id, { before: ids[4] }, 4);
    expect(texts(older)).toEqual(["m0", "m1", "m2", "m3"]);
    expect(older.before).toBe(false);
    const around = await listMessages(db, nikon, id, { around: ids[3] }, 2);
    expect(texts(around)).toEqual(["m2", "m3", "m4", "m5"]);
    expect(around).toMatchObject({ before: true, after: true });
    const newer = await listMessages(db, nikon, id, { after: ids[5] }, 5);
    expect(texts(newer)).toEqual(["m6"]);
    expect(newer.after).toBe(false);
  });

  it("ветка: ответы не в ленте, счётчик у первого сообщения, второй уровень нельзя", async () => {
    const root = (await say(ivan, general, "Kto bierze Studio Fala?"))!;
    const reply = (await say(nikon, general, "Ja", { parentId: root.id }))!;
    await say(artem, general, "Super", { parentId: root.id });
    expect((await listMessages(db, ivan, general)).items.map((m) => m.id)).not.toContain(reply.id);
    expect((await getMessage(db, ivan, root.id))!.replies).toMatchObject({ count: 2, users: [artem.userId, nikon.userId].sort() });
    expect((await getThread(db, ivan, root.id))!.map((m) => m.body)).toEqual(["Kto bierze Studio Fala?", "Ja", "Super"]);
    await expect(say(ivan, general, "x", { parentId: reply.id })).rejects.toThrow("hub_chat_depth");
    const other = await createChannel(db, ivan, "inny");
    await expect(say(ivan, other, "x", { parentId: root.id })).rejects.toThrow();

    // Удалённое начало ветки остаётся пустым местом, пока есть ответы.
    await setDeleted(db, ivan, root.id, true);
    const shown = (await listMessages(db, nikon, general)).items.find((m) => m.id === root.id);
    expect(shown).toMatchObject({ deleted: true, body: "" });
    await setDeleted(db, ivan, root.id, false);
  });

  it("правит и удаляет только автор, «Cofnij» возвращает", async () => {
    const m = (await say(ivan, general, "Literowka"))!;
    expect(await editMessage(db, nikon, m.id, "Hak")).toBeNull();
    expect(await setDeleted(db, nikon, m.id, true)).toBe(false);
    expect(await editMessage(db, ivan, m.id, "")).toBeNull();
    const edited = await editMessage(db, ivan, m.id, `Literówka <@${artem.userId}>`);
    expect(edited).toMatchObject({ body: `Literówka <@${artem.userId}>` });
    expect(edited!.editedAt).not.toBeNull();
    expect(await setDeleted(db, ivan, m.id, true)).toBe(true);
    expect((await listMessages(db, nikon, general)).items.map((x) => x.id)).not.toContain(m.id);
    expect(await searchMessages(db, nikon, "literówka")).toEqual([]);
    await setDeleted(db, ivan, m.id, false);
    expect(await searchMessages(db, nikon, "literowka")).toHaveLength(1);
    // Автора подменить нельзя.
    await expect(
      pgAsUser(pg, nikon.userId, () =>
        pg.query("insert into hub.chat_messages (organization_id, channel_id, author_id, body) values ($1, $2, $3, 'x')", [org, general, ivan.userId])),
    ).rejects.toThrow(/permission denied/);
  });

  it("реакции: одна от человека, снимается только своя", async () => {
    const m = (await say(ivan, general, "Reklama działa"))!;
    await setReaction(db, nikon, m.id, "🎉", true);
    await setReaction(db, nikon, m.id, "🎉", true);
    await setReaction(db, artem, m.id, "🎉", true);
    await setReaction(db, ivan, m.id, "🎉", false);
    expect((await getMessage(db, ivan, m.id))!.reactions).toEqual([{ emoji: "🎉", users: [nikon.userId, artem.userId] }]);
    await setReaction(db, nikon, m.id, "🎉", false);
    expect((await getMessage(db, ivan, m.id))!.reactions).toEqual([{ emoji: "🎉", users: [artem.userId] }]);
  });

  it("файл до отправки видит только хозяин, чужой к сообщению не прикрепить", async () => {
    const file = (await saveFile(db, ivan, { name: "brief.pdf", mime: "application/pdf", content: Buffer.from("pdf") }))!;
    expect(await getFile(db, nikon, file.id)).toBeNull();
    expect((await say(nikon, general, "cudzy", { fileIds: [file.id] }))!.files).toEqual([]);
    const m = (await say(ivan, general, "", { fileIds: [file.id] }))!;
    expect(m.files).toEqual([{ id: file.id, name: "brief.pdf", mime: "application/pdf", size: 3 }]);
    expect((await getFile(db, nikon, file.id))?.name).toBe("brief.pdf");
    expect(await searchMessages(db, nikon, "brief")).toHaveLength(1);
    await setDeleted(db, ivan, m.id, true);
    expect(await getFile(db, nikon, file.id)).toBeNull();
  });

  it("задача из сообщения видна в чате, из задачи есть путь назад, ссылка становится карточкой", async () => {
    const m = (await say(ivan, general, "Poprawić cennik"))!;
    const task = await createTask(db, nikon.userId, org, { title: "Poprawić cennik", assigneeId: nikon.userId });
    signals.length = 0;
    expect((await linkTask(db, nikon, m.id, task.id))!.tasks).toEqual([{ id: task.id, title: "Poprawić cennik", status: "todo" }]);
    expect(signals).toMatchObject([{ kind: "message", message: m.id }]);
    expect((await getTask(db, ivan.userId, org, task.id))!.sourceChat).toBe(`/czat?k=${general}&m=${m.id}`);
    const shared = (await say(ivan, general, `Patrz\n/zadania?z=${task.id}`))!;
    expect(shared.refs).toEqual([
      { kind: "task", id: task.id, title: "Poprawić cennik", status: "todo", dueOn: null, assigneeId: nikon.userId, note: null },
    ]);
    expect((await say(ivan, general, `/klienci/${randomUUID()}`))!.refs).toEqual([]);

    // Задача из личного сообщения: третий видит задачу, но не ссылку в чужую переписку.
    const dm = (await openDirect(db, ivan, nikon.userId))!;
    const secret = (await say(ivan, dm, "Zadzwonić"))!;
    const task2 = await createTask(db, ivan.userId, org, { title: "Zadzwonić" });
    await linkTask(db, ivan, secret.id, task2.id);
    expect((await getTask(db, artem.userId, org, task2.id))!.sourceChat).toBeNull();
    expect((await getTask(db, nikon.userId, org, task2.id))!.sourceChat).toContain(dm);
  });
});
