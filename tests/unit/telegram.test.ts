import { describe, expect, it, vi } from "vitest";
import {
  createTelegramBot,
  sendTelegramLead,
  telegramManualInput,
  telegramMessage,
  agentQueueMessage,
  tokenHash,
  type TelegramRepository,
} from "@/lib/notify/telegram";
const ID = "71000000-0000-4000-8000-000000000001";
const lead = {
  id: ID,
  client_name: "Żaneta <script> 🎉",
  phone_e164: null,
  email: null,
  event_type: null,
  event_date: null,
  event_city: null,
  guests: null,
  message: "A & B",
  source_label: "Strona",
};
function setup(enabled = true) {
  const calls: unknown[] = [];
  const fetchMock: typeof fetch = vi.fn(async (_url, init) => {
    calls.push(init?.body);
    return Response.json({
      ok: true,
      result: { message_id: 1, chat: { id: 123, type: "private" }, date: 1, text: "test" },
    });
  });
  const repository: TelegramRepository = {
    redeem: vi.fn().mockResolvedValue(true),
    isLinked: vi.fn().mockResolvedValue(true),
    ingest: vi.fn().mockResolvedValue({ id: ID }),
    contact: vi.fn().mockResolvedValue(false),
  };
  const bot = createTelegramBot({
    token: "123:test",
    username: "BarowoCrmBot",
    repository,
    siteUrl: "https://app.example.com",
    enabled,
    fetch: fetchMock,
  });
  return { bot, repository, calls, fetchMock };
}
function command(text: string) {
  return {
    update_id: 1,
    message: {
      message_id: 1,
      date: 1,
      chat: { id: 123, type: "private" as const, first_name: "Test" },
      from: { id: 456, is_bot: false, first_name: "Test" },
      text,
      entities: [{ offset: 0, length: text.split(" ")[0].length, type: "bot_command" as const }],
    },
  };
}
it("escapes client content and handles missing details", () => {
  const message = telegramMessage(lead);
  expect(message).toContain("&lt;script&gt;");
  expect(message).toContain("A &amp; B");
  expect(message).not.toContain("undefined");
  expect(message).toContain("Data do ustalenia");
  expect(telegramManualInput("Anna | 600 100 200 | 12.06.2027 | Gdynia | Wesele")).toMatchObject({
    client_name: "Anna",
    phone_e164: "+48600100200",
    event_date: "2027-06-12",
  });
});
it("outbound is off by default and never calls transport", async () => {
  const { bot, fetchMock } = setup(false);
  expect(await sendTelegramLead(bot, lead, "123", "https://app.example.com")).toEqual({
    status: "disabled",
  });
  expect(fetchMock).not.toHaveBeenCalled();
});
it("notification buttons and bot commands only call mock Telegram API", async () => {
  const { bot, repository, fetchMock } = setup();
  await sendTelegramLead(bot, lead, "123", "https://app.example.com", true);
  await bot.handleUpdate(command(`/start ${"a".repeat(64)}`));
  expect(repository.redeem).toHaveBeenCalledWith(await tokenHash("a".repeat(64)), "123", "456");
  await bot.handleUpdate({ ...command("/nowylead Anna | 600100200 | 12.06.2027"), update_id: 2 });
  expect(repository.ingest).toHaveBeenCalledWith(
    "123",
    "456",
    expect.objectContaining({ client_name: "Anna" }),
    2,
  );
  expect(fetchMock).toHaveBeenCalledTimes(3);
});
it("invalid data or unlinked chat cannot create a lead", async () => {
  const { bot, repository } = setup();
  await bot.handleUpdate(command("/nowylead Anna | broken"));
  expect(repository.ingest).not.toHaveBeenCalled();
  vi.mocked(repository.isLinked).mockResolvedValue(false);
  await bot.handleUpdate(command("/nowylead Anna | 600100200"));
  expect(repository.ingest).not.toHaveBeenCalled();
});

describe("telegramMessage — kabinet agenta", () => {
  const agentLead = {
    id: "00000000-0000-4000-8000-000000000001",
    client_name: "Anna",
    phone_e164: "+48511000111",
    email: null,
    event_type: null,
    event_date: null,
    event_city: null,
    guests: null,
    message: "Klient zostawił numer",
    source_label: "Strona agentwkapeluszu.pl",
    topic: "Prośba o kontakt",
    campaign: "refi-gdansk",
  };
  it("pokazuje tylko imię i numer — bez źródła, kampanii i tematu", () => {
    const msg = telegramMessage(agentLead);
    expect(msg).toContain("Anna");
    expect(msg).toContain("<code>+48 511 000 111</code>");
    expect(msg).not.toContain("refi-gdansk");
    expect(msg).not.toContain("agentwkapeluszu");
    expect(msg).not.toContain("Prośba o kontakt");
  });
  it("kilka osób w kolejce = jedna wiadomość z przyciskami Numer 1, Numer 2", () => {
    const second = { id: "00000000-0000-4000-8000-000000000002", client_name: "Jan", phone_e164: "+48600700800" };
    const { text, keyboard } = agentQueueMessage([agentLead, second], "unanswered_15m");
    expect(text).toContain("1.");
    expect(text).toContain("2.");
    expect(text).toContain("Jan");
    const buttons = keyboard.inline_keyboard.flat();
    expect(buttons.map((b) => b.text)).toEqual(["👤 Numer 1", "👤 Numer 2"]);
    expect(buttons.map((b) => ("callback_data" in b ? b.callback_data : ""))).toEqual([
      `pick:${agentLead.id}`,
      `pick:${second.id}`,
    ]);
    expect(agentQueueMessage([]).text).toContain("Wszyscy skontaktowani");
  });
});

it("po kliknięciu Numer N lista w wiadomości się odświeża (synchronizacja z CRM)", async () => {
  const { bot, repository, calls } = setup();
  repository.contact = vi.fn().mockResolvedValue(true);
  repository.queue = vi.fn().mockResolvedValue([{ id: ID, client_name: "Jan", phone_e164: "+48600700800" }]);
  await bot.handleUpdate({
    update_id: 2,
    callback_query: {
      id: "cb1",
      chat_instance: "x",
      from: { id: 456, is_bot: false, first_name: "Test" },
      data: `contact:${ID}`,
      message: {
        message_id: 9,
        date: 1,
        chat: { id: 123, type: "private", first_name: "Test" },
        text: "⏰ Przypomnienie: oddzwoń\nCzeka na telefon: 2",
      },
    },
  });
  expect(repository.contact).toHaveBeenCalledWith("123", "456", ID);
  const edit = calls.map(String).find((body) => body.includes("Czekają na telefon"));
  expect(edit).toBeTruthy();
  expect(edit).toContain("Jan");
});

it("wybór osoby z listy pokazuje kontakt i przycisk powrotu", async () => {
  const { bot, repository, calls } = setup();
  repository.queue = vi.fn().mockResolvedValue([{ id: ID, client_name: "Jan", phone_e164: "+48600700800" }]);
  await bot.handleUpdate({
    update_id: 3,
    callback_query: {
      id: "cb2", chat_instance: "x", from: { id: 456, is_bot: false, first_name: "Test" }, data: `pick:${ID}`,
      message: { message_id: 9, date: 1, chat: { id: 123, type: "private", first_name: "Test" }, text: "📋 Czekają na telefon" },
    },
  });
  const edit = calls.map(String).find((body) => body.includes("Wróć do listy"));
  expect(edit).toContain("Jan");
  expect(edit).toContain(`contact:${ID}`);
});
