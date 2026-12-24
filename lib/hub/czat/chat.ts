import { z } from "zod";
import type { TaskStatus } from "../tasks.ts";

/** Чат Hub: типы и правила без базы (можно и в браузере). Решение 082. */

export type ChatChannel = {
  id: string;
  kind: "team" | "client" | "direct";
  /** Общий канал: имя без «#». Канал клиента: имя клиента. Личный: пусто, имя берётся из профиля personId. */
  name: string;
  clientId: string | null;
  /** Этап клиента 0–7, у остальных каналов null. */
  stage: number | null;
  /** Собеседник в личном канале. */
  personId: string | null;
  last: { at: string; authorId: string | null; body: string; files: number } | null;
  unread: number;
  /** Сколько из непрочитанных лично мне: упоминания и личные сообщения. */
  mentions: number;
  readAt: string | null;
};

export type ChatFile = { id: string; name: string; mime: string; size: number };
export type ChatReaction = { emoji: string; users: string[] };
/** Карточка вместо ссылки на задачу, клиента или письмо. */
export type ChatRef =
  | { kind: "task"; id: string; title: string; status: TaskStatus; dueOn: string | null; assigneeId: string | null; note: string | null }
  | { kind: "client"; id: string; title: string; stage: number }
  | { kind: "mail"; id: string; title: string; note: string | null };
export type ChatMessage = {
  id: string;
  channelId: string;
  parentId: string | null;
  authorId: string | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  files: ChatFile[];
  reactions: ChatReaction[];
  tasks: { id: string; title: string; status: TaskStatus }[];
  refs: ChatRef[];
  replies: { count: number; lastAt: string; users: string[] } | null;
  /** Только в браузере: ещё не подтверждено сервером. */
  state?: "sending" | "failed";
};
/** Кусок канала по времени. before/after: есть ли сообщения дальше в эту сторону. */
export type ChatPage = { items: ChatMessage[]; before: boolean; after: boolean };
export type ChatHit = {
  id: string;
  parentId: string | null;
  channelId: string;
  authorId: string | null;
  body: string;
  createdAt: string;
};
export type ChatEvent =
  | { kind: "message"; channel: string; message: string; parent: string | null }
  | { kind: "channel" | "read"; channel: string }
  | { kind: "typing"; channel: string; user: string }
  | { kind: "online"; users: string[] };

export const REACTIONS = ["👍", "✅", "👀", "🔥", "❤️", "😂", "🎉", "🤔"] as const;
export const MAX_BODY = 4000;
export const MAX_FILES = 10;
export const MAX_FILE = 10 * 1024 * 1024;
export const INLINE_IMAGES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const PAGE = 40;

export const messageSchema = z
  .object({
    /** id задаёт браузер: повтор после обрыва связи не создаст второе сообщение. */
    id: z.uuid(),
    channelId: z.uuid(),
    parentId: z.uuid().nullable(),
    // Запас сверх MAX_BODY: имя «@Ivan» в базе хранится длиннее, как <@id>.
    body: z.string().trim().max(8000),
    fileIds: z.array(z.uuid()).max(MAX_FILES),
  })
  .refine((m) => m.body || m.fileIds.length, "empty");
export type NewMessage = z.infer<typeof messageSchema>;

/** «#Nowe Pomysły » → «nowe-pomysły». */
export const channelName = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");

// ───────────── Упоминания: в поле «@Ivan», в базе <@id>, потому что имя в профиле можно сменить ─────────────

export const EVERYONE = "all";
export type Mentionable = { id: string; name: string };
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function encodeMentions(text: string, people: Mentionable[]) {
  if (!people.length) return text;
  // Длинные имена первыми: «@Jan Nowak» не должен стать «@Jan» и хвостом.
  const names = [...people].sort((a, b) => b.name.length - a.name.length);
  const re = new RegExp(`(^|[\\s(])@(${names.map((p) => escape(p.name)).join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return text.replace(re, (_, before: string, name: string) => {
    const person = names.find((p) => p.name.toLowerCase() === name.toLowerCase())!;
    return `${before}<@${person.id}>`;
  });
}

const MENTION = /<@([\w-]+)>/g;
export const decodeMentions = (body: string, people: Mentionable[], unknown = "?") =>
  body.replace(MENTION, (_, id: string) => `@${people.find((p) => p.id === id)?.name ?? unknown}`);

/** Кого касается сообщение. «Wszyscy» = вся команда. Чужие id отбрасываются. */
export function mentionedIds(body: string, team: string[]) {
  const ids = new Set([...body.matchAll(MENTION)].map((m) => m[1]));
  return ids.has(EVERYONE) ? team : team.filter((id) => ids.has(id));
}

/** Что человек набирает после «@» прямо перед курсором; null = подсказка не нужна. */
export function mentionQuery(text: string, caret: number) {
  const m = /(?:^|[\s(])@([\p{L}\p{N}]*)$/u.exec(text.slice(0, caret));
  return m ? { query: m[1], from: caret - m[1].length - 1 } : null;
}

// ───────────── Ссылки на задачу, клиента и письмо ─────────────

const UUID = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const HOST = "https?:\\/\\/(?:(?:www\\.)?owocrm\\.com|localhost(?::\\d+)?)";
const REF = `(?:${HOST})?\\/(?:zadania\\?(?:[^\\s#]*&)?z=|klienci\\/|poczta\\?(?:[^\\s#]*&)?w=)${UUID}(?:[&#][^\\s]*)?`;
const URL_RE = `https?:\\/\\/[^\\s<>"]*[^\\s<>".,;:!?)\\]}'’”]`;

export type RefKey = { kind: ChatRef["kind"]; id: string };
export function refOf(url: string): RefKey | null {
  if (!new RegExp(`^${REF}$`, "i").test(url)) return null;
  const kind = /\/zadania\?/.test(url) ? "task" : /\/klienci\//.test(url) ? "client" : "mail";
  const param = { task: "[?&]z=", client: "\\/klienci\\/", mail: "[?&]w=" }[kind];
  const id = new RegExp(`${param}(${UUID})`, "i").exec(url)![1].toLowerCase();
  return { kind, id };
}
export const refHref = ({ kind, id }: RefKey) =>
  ({ task: `/zadania?z=${id}`, client: `/klienci/${id}`, mail: `/poczta?w=${id}` })[kind];

export type Token =
  | { type: "text"; text: string }
  | { type: "mention"; id: string }
  | { type: "link"; url: string }
  | ({ type: "ref" } & RefKey);

/** Разбирает текст сообщения: всё, что не распознано, остаётся обычным текстом. */
export function tokenize(body: string): Token[] {
  const re = new RegExp(`<@([\\w-]+)>|(?<=^|[\\s(])(${REF})|(${URL_RE})`, "gi");
  const out: Token[] = [];
  let at = 0;
  for (const m of body.matchAll(re)) {
    if (m.index > at) out.push({ type: "text", text: body.slice(at, m.index) });
    const ref = m[2] ? refOf(m[2]) : null;
    out.push(m[1] ? { type: "mention", id: m[1] } : ref ? { type: "ref", ...ref } : { type: "link", url: m[0] });
    at = m.index + m[0].length;
  }
  if (at < body.length) out.push({ type: "text", text: body.slice(at) });
  return out;
}

export function refsIn(body: string): RefKey[] {
  const seen = new Set<string>();
  return tokenize(body).flatMap((t) => {
    if (t.type !== "ref" || seen.has(t.id)) return [];
    seen.add(t.id);
    return [{ kind: t.kind, id: t.id }];
  });
}

/** Строка, где только ссылка с карточкой, в тексте уже не нужна: её заменяет карточка под ним. */
export const withoutCardLines = (body: string, refs: ChatRef[]) =>
  body
    .split("\n")
    .filter((line) => {
      const ref = refOf(line.trim());
      return !ref || !refs.some((r) => r.id === ref.id);
    })
    .join("\n")
    .trim();

/** Одна строка для списка каналов и поиска. Вместо адреса задачи, клиента или письма слово «Zadanie» и т. п. */
export const preview = (body: string, people: Mentionable[], refs: Record<ChatRef["kind"], string>) =>
  decodeMentions(body, people)
    .split(/\s+/)
    .map((word) => {
      const ref = refOf(word);
      return ref ? refs[ref.kind] : word;
    })
    .join(" ")
    .trim();

// ───────────── Лента ─────────────

/** Удалённое сообщение остаётся в ленте, только пока под ним есть ответы. */
const visible = (m: ChatMessage) => !m.deleted || (m.replies?.count ?? 0) > 0;

/** Новое или изменённое сообщение на своё место по времени. */
export function upsert(items: ChatMessage[], message: ChatMessage): ChatMessage[] {
  const rest = items.filter((m) => m.id !== message.id);
  if (!visible(message)) return rest;
  let i = rest.length;
  while (i > 0 && rest[i - 1].createdAt > message.createdAt) i--;
  return [...rest.slice(0, i), message, ...rest.slice(i)];
}

export function toggleReaction(reactions: ChatReaction[], emoji: string, userId: string): ChatReaction[] {
  const found = reactions.find((r) => r.emoji === emoji);
  if (!found) return [...reactions, { emoji, users: [userId] }];
  const users = found.users.includes(userId) ? found.users.filter((u) => u !== userId) : [...found.users, userId];
  return reactions.flatMap((r) => (r !== found ? [r] : users.length ? [{ emoji, users }] : []));
}

const GROUP_MS = 5 * 60_000;
/** Подряд от одного человека за пять минут: имя и аватар один раз. */
export const continues = (prev: ChatMessage | undefined, m: ChatMessage) =>
  Boolean(prev) && !prev!.deleted && !m.deleted && prev!.authorId === m.authorId &&
  Date.parse(m.createdAt) - Date.parse(prev!.createdAt) < GROUP_MS;

/** Черновик задачи из сообщения: первая строка без ссылок и упоминаний. */
export function taskTitle(body: string, people: Mentionable[]) {
  const text = tokenize(body)
    .map((t) => (t.type === "text" ? t.text : t.type === "mention" && t.id !== EVERYONE ? decodeMentions(`<@${t.id}>`, people).slice(1) : ""))
    .join("");
  const line = text.split("\n").map((l) => l.replace(/\s+/g, " ").replace(/^[\s,:;-]+/, "").trim()).find(Boolean) ?? "";
  return line.length > 200 ? `${line.slice(0, 199).trimEnd()}…` : line;
}

export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
