import { Bot, InlineKeyboard } from "grammy";
import { z } from "zod";
import { normalizeLead, type NormalizedLead } from "../leads/ingest.ts";
import { t } from "../i18n.ts";
export type NotificationLead = {
  id: string;
  client_name: string;
  phone_e164: string | null;
  email: string | null;
  event_type: string | null;
  event_date: string | null;
  event_city: string | null;
  guests: number | null;
  message: string;
  source_label: string;
  /** Kabinet agenta: temat zapytania i kampania reklamowa (utm). */
  topic?: string | null;
  campaign?: string | null;
};
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
}
/** CRM agenta działa na jego domenie (agentwkapeluszu.pl/crm). */
export const AGENT_CRM_ORIGIN = process.env.AGENT_CRM_ORIGIN || "https://agentwkapeluszu.pl";
export function leadUrl(siteUrl: string, id: string, agent = false) {
  z.uuid().parse(id);
  const url = new URL(siteUrl);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("invalid_site_url");
  // Kabinet agenta pracuje w nowym CRM (/crm), reszta — w starym panelu.
  return agent ? new URL(`/crm/leady?lead=${id}`, AGENT_CRM_ORIGIN).href : new URL(`/leady/${id}`, url).href;
}
/** Lead z kabinetu agenta (formularz „oddzwoń”): temat bez daty wydarzenia. */
export function isAgentLead(lead: Pick<NotificationLead, "topic" | "event_type" | "event_date">) {
  return Boolean(lead.topic && !lead.event_type && !lead.event_date);
}
export type QueueItem = { id: string; client_name: string; phone_e164: string | null };
/** +48500600700 → +48 500 600 700 */
export function formatPhone(phone: string | null) {
  if (!phone) return "brak numeru";
  const m = /^\+48(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return m ? `+48 ${m[1]} ${m[2]} ${m[3]}` : phone;
}
/** Jedna wiadomość z całą kolejką osób czekających na telefon; przyciski „✅ Numer N” oznaczają kontakt. */
export function agentQueueMessage(
  items: QueueItem[],
  kind: import("./email.ts").NotificationKind | "update" = "new_lead",
) {
  const list = items.slice(0, 10);
  const keyboard = new InlineKeyboard();
  if (!list.length) return { text: "✅ <b>Wszyscy skontaktowani</b>\nNikt nie czeka na telefon.", keyboard };
  const head =
    kind === "new_lead" ? "🔔 <b>Nowe zgłoszenie</b>" : kind === "update" ? "📋 <b>Czekają na telefon</b>" : "⏰ <b>Przypomnienie: oddzwoń</b>";
  const name = (item: QueueItem) => `<b>${escapeHtml(item.client_name.slice(0, 80))}</b>`;
  // <code> — w Telegramie numer kopiuje się jednym dotknięciem.
  const phone = (item: QueueItem) => (item.phone_e164 ? `<code>${escapeHtml(formatPhone(item.phone_e164))}</code>` : escapeHtml(formatPhone(null)));
  if (list.length === 1) {
    keyboard.text("✅ Skontaktowano", `contact:${list[0].id}`);
    return { text: `${head}\n\n👤 ${name(list[0])}\n📞 ${phone(list[0])}`, keyboard };
  }
  const rows = list.map((item, i) => `<b>${i + 1}.</b> ${name(item)} — ${phone(item)}`);
  list.forEach((item, i) => {
    keyboard.text(`👤 Numer ${i + 1}`, `pick:${item.id}`);
    if (i % 2 === 1) keyboard.row();
  });
  return {
    text: `${head}\nCzeka na telefon: <b>${items.length}</b>\n\n${rows.join("\n")}\n\nWybierz numer, żeby zobaczyć kontakt i oznaczyć, że już dzwoniłeś.`,
    keyboard,
  };
}
/** Widok jednej osoby z kolejki: kontakt + „Skontaktowano” + powrót do listy. */
export function agentLeadDetail(item: QueueItem) {
  const keyboard = new InlineKeyboard()
    .text("✅ Skontaktowano", `contact:${item.id}`)
    .row()
    .text("⬅️ Wróć do listy", "list");
  const phone = item.phone_e164 ? `<code>${escapeHtml(formatPhone(item.phone_e164))}</code>` : escapeHtml(formatPhone(null));
  return { text: `👤 <b>${escapeHtml(item.client_name.slice(0, 80))}</b>\n📞 ${phone}`, keyboard };
}
export function telegramMessage(
  lead: NotificationLead,
  kind: import("./email.ts").NotificationKind = "new_lead",
) {
  if (isAgentLead(lead)) {
    // Kabinet agenta: tylko imię i numer — źródło i kampania nie są agentowi potrzebne.
    return agentQueueMessage([lead], kind).text;
  }
  const date = lead.event_date?.split("-").reverse().join(".") ?? t("notifications.noDate");
  return [
    `${t(kind === "new_lead" ? "notifications.newLead" : kind === "unanswered_15m" ? "notifications.reminder15" : "notifications.reminder2h")} · ${escapeHtml(lead.event_type ?? "")} · ${date}`,
    `<b>${escapeHtml(lead.client_name.slice(0, 200))}</b> · ${escapeHtml(lead.phone_e164 || lead.email || t("notifications.noContact"))}`,
    [
      lead.event_city,
      lead.guests === null ? null : t("notifications.guests", { count: lead.guests }),
    ]
      .filter(Boolean)
      .map((value) => escapeHtml(value!))
      .join(" · "),
    escapeHtml(t("notifications.source", { source: lead.source_label.slice(0, 120) })),
    escapeHtml(lead.message.slice(0, 500)),
  ]
    .filter(Boolean)
    .join("\n");
}
export async function sendTelegramLead(
  bot: Bot,
  lead: NotificationLead,
  chatId: string,
  siteUrl: string,
  enabled = false,
  kind: import("./email.ts").NotificationKind = "new_lead",
  queue?: QueueItem[],
) {
  if (!enabled) return { status: "disabled" as const };
  if (isAgentLead(lead)) {
    const message = agentQueueMessage(queue ?? [lead], kind);
    message.keyboard.row().url("📋 Otwórz CRM", new URL("/crm/leady", leadUrl(siteUrl, lead.id, true)).href);
    await bot.api.sendMessage(chatId, message.text, { parse_mode: "HTML", reply_markup: message.keyboard });
    return { status: "sent" as const };
  }
  const keyboard = new InlineKeyboard()
    .text(t("notifications.contacted"), `contact:${lead.id}`)
    .row();
  if (!(lead.topic && !lead.event_type && !lead.event_date)) keyboard.url(t("notifications.offer"), leadUrl(siteUrl, lead.id));
  keyboard.url(t("notifications.open"), leadUrl(siteUrl, lead.id));
  await bot.api.sendMessage(chatId, telegramMessage(lead, kind), {
    parse_mode: "HTML",
    reply_markup: keyboard,
  });
  return { status: "sent" as const };
}
export async function tokenHash(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function telegramManualInput(text: string) {
  const [name, contact = "", date = "", city = "", event_type = ""] = text
    .split("|")
    .map((value) => value.trim());
  const event_date = /^\d{2}\.\d{2}\.\d{4}$/.test(date)
    ? date.split(".").reverse().join("-")
    : date;
  return normalizeLead({
    name,
    phone: contact.includes("@") ? "" : contact,
    email: contact.includes("@") ? contact : "",
    event_date,
    city,
    event_type,
  });
}
export type TelegramRepository = {
  redeem(hash: string, chat: string, user: string): Promise<boolean>;
  isLinked(chat: string, user: string): Promise<boolean>;
  ingest(
    chat: string,
    user: string,
    lead: NormalizedLead,
    updateId: number,
  ): Promise<{ id: string }>;
  contact(chat: string, user: string, leadId: string): Promise<boolean>;
  /** Osoby czekające na telefon w firmie powiązanej z czatem (kabinet agenta). */
  queue?(chat: string, user: string): Promise<QueueItem[]>;
};
export function createTelegramBot(options: {
  token: string;
  username: string;
  repository: TelegramRepository;
  siteUrl: string;
  enabled?: boolean;
  fetch?: typeof fetch;
}) {
  const bot = new Bot(options.token, {
    botInfo: {
      id: Number(options.token.split(":")[0]),
      is_bot: true,
      first_name: "Barowo CRM",
      username: options.username,
      can_join_groups: false,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
      can_connect_to_business: false,
      has_main_web_app: false,
      has_topics_enabled: false,
      allows_users_to_create_topics: false,
      can_manage_bots: false,
      supports_join_request_queries: false,
      supports_guest_queries: false,
    },
    client: { fetch: options.fetch ?? globalThis.fetch },
  });
  // Disabled by default, including replies/getMe: importing or calling the bot cannot send accidentally.
  bot.api.config.use(async (previous, method, payload, signal) => {
    if (!options.enabled) throw new Error("outbound_disabled");
    return previous(method, payload, signal);
  });
  bot.use(async (ctx, next) => {
    if (ctx.chat?.type === "private" && ctx.from) await next();
  });
  bot.command("start", async (ctx) => {
    const token = ctx.match;
    if (!/^[a-f0-9]{64}$/.test(token)) {
      await ctx.reply(t("notifications.invalidLink"));
      return;
    }
    const ok = await options.repository.redeem(
      await tokenHash(token),
      String(ctx.chat.id),
      String(ctx.from!.id),
    );
    await ctx.reply(t(ok ? "notifications.linked" : "notifications.invalidLink"));
  });
  bot.command("nowylead", async (ctx) => {
    const chat = String(ctx.chat.id);
    const user = String(ctx.from!.id);
    if (!(await options.repository.isLinked(chat, user))) {
      await ctx.reply(t("notifications.notLinked"));
      return;
    }
    if (!ctx.match) {
      await ctx.reply(t("notifications.manualHelp"));
      return;
    }
    let input: NormalizedLead;
    try {
      input = telegramManualInput(ctx.match);
    } catch {
      await ctx.reply(t("notifications.invalidLead"));
      return;
    }
    const lead = await options.repository.ingest(chat, user, input, ctx.update.update_id);
    await ctx.reply(t("notifications.manualAdded"), {
      reply_markup: new InlineKeyboard().url(
        t("notifications.open"),
        leadUrl(options.siteUrl, lead.id),
      ),
    });
  });
  bot.callbackQuery(/^contact:([0-9a-f-]{36})$/, async (ctx) => {
    const id = ctx.match[1];
    const ok =
      z.uuid().safeParse(id).success &&
      (await options.repository.contact(String(ctx.chat!.id), String(ctx.from.id), id));
    await ctx.answerCallbackQuery({
      text: t(ok ? "notifications.contactSaved" : "notifications.noAccess"),
    });
    // Odświeżamy listę w wiadomości: zostają tylko ci, do których jeszcze nie dzwoniono.
    if (ok && /^(🔔 Nowe zgłoszenie|⏰ Przypomnienie: oddzwoń|📋 Czekają na telefon|👤 )/u.test(ctx.callbackQuery.message?.text ?? "")) await showList(ctx);
  });
  // Lista → wybór osoby → szczegóły z przyciskiem „Wróć do listy”.
  const showList = async (ctx: import("grammy").Context) => {
    if (!options.repository.queue) return;
    try {
      const message = agentQueueMessage(
        await options.repository.queue(String(ctx.chat!.id), String(ctx.from!.id)),
        "update",
      );
      message.keyboard.row().url("📋 Otwórz CRM", new URL("/crm/leady", AGENT_CRM_ORIGIN).href);
      await ctx.editMessageText(message.text, { parse_mode: "HTML", reply_markup: message.keyboard });
    } catch {
      // wiadomość bez zmian albo za stara do edycji — nic nie robimy
    }
  };
  bot.callbackQuery("list", async (ctx) => {
    await ctx.answerCallbackQuery();
    await showList(ctx);
  });
  bot.callbackQuery(/^pick:([0-9a-f-]{36})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!options.repository.queue) return;
    const items = await options.repository.queue(String(ctx.chat!.id), String(ctx.from.id));
    const item = items.find((x) => x.id === ctx.match[1]);
    if (!item) return showList(ctx); // już skontaktowany (np. w CRM)
    const detail = agentLeadDetail(item);
    try {
      await ctx.editMessageText(detail.text, { parse_mode: "HTML", reply_markup: detail.keyboard });
    } catch {
      // bez zmian
    }
  });
  return bot;
}
