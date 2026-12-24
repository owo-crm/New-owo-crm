import { describe, expect, it } from "vitest";
import {
  channelName, continues, decodeMentions, encodeMentions, fileSize, mentionQuery, mentionedIds, preview, refOf, refsIn, taskTitle, toggleReaction,
  tokenize, upsert, withoutCardLines, type ChatMessage,
} from "@/lib/hub/czat/chat";

const IVAN = "00000000-0000-4000-8000-0000000000a1";
const JAN = "00000000-0000-4000-8000-0000000000a2";
const JAN2 = "00000000-0000-4000-8000-0000000000a3";
const TASK = "10000000-0000-4000-8000-0000000000b1";
const people = [
  { id: "all", name: "wszyscy" }, { id: JAN, name: "Jan" }, { id: IVAN, name: "Ivan" }, { id: JAN2, name: "Jan Nowak" },
];
const message = (id: string, createdAt: string, patch: Partial<ChatMessage> = {}): ChatMessage => ({
  id, createdAt, channelId: "c", parentId: null, authorId: IVAN, body: id, editedAt: null, deleted: false,
  files: [], reactions: [], tasks: [], refs: [], replies: null, ...patch,
});

describe("Czat: упоминания", () => {
  it("имя → id и обратно, длинное имя раньше короткого, адрес почты не трогает", () => {
    const text = "Hej @ivan, @Jan Nowak i (@Jan) piszą na ivan@owoads.com, @Janek nie";
    const body = encodeMentions(text, people);
    expect(body).toBe(`Hej <@${IVAN}>, <@${JAN2}> i (<@${JAN}>) piszą na ivan@owoads.com, @Janek nie`);
    expect(decodeMentions(body, people)).toBe("Hej @Ivan, @Jan Nowak i (@Jan) piszą na ivan@owoads.com, @Janek nie");
  });
  it("кого касается: только люди из команды, «wszyscy» = все", () => {
    expect(mentionedIds(`<@${IVAN}> <@obcy>`, [IVAN, JAN])).toEqual([IVAN]);
    expect(mentionedIds("<@all>", [IVAN, JAN])).toEqual([IVAN, JAN]);
  });
  it("подсказка открывается после «@» в начале слова", () => {
    expect(mentionQuery("cześć @Iv", 9)).toEqual({ query: "Iv", from: 6 });
    expect(mentionQuery("@", 1)).toEqual({ query: "", from: 0 });
    expect(mentionQuery("ivan@o", 6)).toBeNull();
    expect(mentionQuery("@Ivan ok", 8)).toBeNull();
  });
});

describe("Czat: ссылки", () => {
  it("узнаёт задачу, клиента и письмо, свои адреса и чужие отличает", () => {
    expect(refOf(`/zadania?z=${TASK}`)).toEqual({ kind: "task", id: TASK });
    expect(refOf(`https://owocrm.com/poczta?f=raporty&w=${TASK}`)).toEqual({ kind: "mail", id: TASK });
    expect(refOf(`https://owocrm.com/klienci/${TASK}`)).toEqual({ kind: "client", id: TASK });
    expect(refOf(`https://example.com/klienci/${TASK}`)).toBeNull();
    expect(refOf("/klienci/abc")).toBeNull();
  });
  it("разбирает текст, точка после адреса остаётся текстом", () => {
    expect(tokenize(`Zobacz https://barowo.pl/a. <@${IVAN}>`)).toEqual([
      { type: "text", text: "Zobacz " }, { type: "link", url: "https://barowo.pl/a" }, { type: "text", text: ". " }, { type: "mention", id: IVAN },
    ]);
    expect(tokenize(`https://zly.pl/zadania?z=${TASK}`)).toEqual([{ type: "link", url: `https://zly.pl/zadania?z=${TASK}` }]);
  });
  it("строка с одной ссылкой уступает место карточке, повтор даёт одну карточку", () => {
    const body = `Gotowe\n/zadania?z=${TASK}\nhttps://owocrm.com/zadania?z=${TASK}`;
    expect(refsIn(body)).toEqual([{ kind: "task", id: TASK }]);
    const card = { kind: "task", id: TASK, title: "T", status: "todo", dueOn: null, assigneeId: null, note: null } as const;
    expect(withoutCardLines(body, [card])).toBe("Gotowe");
    expect(withoutCardLines(body, [])).toBe(body);
  });
});

describe("Czat: лента", () => {
  it("ставит сообщение на место по времени и заменяет по id", () => {
    const a = message("a", "2026-12-24T10:00:00Z");
    const c = message("c", "2026-12-24T10:02:00Z");
    const list = upsert([a, c], message("b", "2026-12-24T10:01:00Z"));
    expect(list.map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(upsert(list, { ...a, body: "x" })[0].body).toBe("x");
  });
  it("удалённое исчезает, но остаётся, пока под ним есть ответы", () => {
    const a = message("a", "2026-12-24T10:00:00Z");
    expect(upsert([a], { ...a, deleted: true })).toEqual([]);
    const replies = { count: 1, lastAt: a.createdAt, users: [JAN] };
    expect(upsert([a], { ...a, deleted: true, replies })).toHaveLength(1);
  });
  it("группирует подряд идущие за пять минут", () => {
    const a = message("a", "2026-12-24T10:00:00Z");
    expect(continues(undefined, a)).toBe(false);
    expect(continues(a, message("b", "2026-12-24T10:04:59Z"))).toBe(true);
    expect(continues(a, message("b", "2026-12-24T10:05:00Z"))).toBe(false);
    expect(continues(a, message("b", "2026-12-24T10:01:00Z", { authorId: JAN }))).toBe(false);
  });
  it("реакция ставится и снимается, пустая пропадает", () => {
    const one = toggleReaction([], "👍", IVAN);
    expect(one).toEqual([{ emoji: "👍", users: [IVAN] }]);
    expect(toggleReaction(one, "👍", JAN)[0].users).toEqual([IVAN, JAN]);
    expect(toggleReaction(one, "👍", IVAN)).toEqual([]);
  });
});

it("Czat: мелочи", () => {
  expect(channelName("  #Nowe Pomysły! ")).toBe("nowe-pomysły");
  expect(channelName("#!")).toBe("");
  expect(taskTitle(`<@${IVAN}>, wyślij ofertę\ndo piątku`, people)).toBe("Ivan, wyślij ofertę");
  expect(taskTitle("https://barowo.pl\nPoprawić cennik", people)).toBe("Poprawić cennik");
  const words = { task: "Zadanie", client: "Klient", mail: "Mail" };
  expect(preview(`a\n\n<@${IVAN}>  b`, people, words)).toBe("a @Ivan b");
  expect(preview(`patrz\n/zadania?z=${IVAN}`, people, words)).toBe("patrz Zadanie");
  expect(fileSize(300)).toBe("1 KB");
  expect(fileSize(2.5 * 1024 * 1024)).toBe("2,5 MB");
});
