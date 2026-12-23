import { one, type Queryable } from "../../db/core.ts";
import { addDays, addMonths } from "../calendar.ts";
import { htmlToText, textToHtml } from "./html.ts";
import { monthLabel, periodLabel } from "./reports.ts";

/**
 * Примерная почта для локальной базы и тестов (scripts/hub-mail-demo.ts). Адреса клиентов в зоне .example.
 * Переводит ящики в режим «demo»: кнопка «Wyślij» только меняет статус, письма никуда не уходят.
 */
type Msg = {
  from: "client" | "us";
  /** Дней назад и время UTC. */
  ago: number;
  at: string;
  text: string;
  bounced?: boolean;
  scheduledIn?: number;
  files?: string[];
  events?: Array<[type: string, ago: number, at: string, detail?: string]>;
};
type DemoThread = {
  box: string;
  client: string | null;
  person: { name: string; email: string };
  subject: string;
  category?: "report" | "notification";
  read?: boolean;
  messages: Msg[];
};

const CLIENTS = [
  { name: "Barowo", contact: "Marta Wiśniewska", email: "marta@barowo.example" },
  { name: "Studio Fala", contact: "Paweł Nowicki", email: "pawel@studiofala.example" },
  { name: "Kwiaciarnia Lila", contact: "Anna Lis", email: "anna@lila.example" },
  { name: "Agent w Kapeluszu", contact: "Adam Zieliński", email: "adam@agent.example" },
  { name: "Moto Serwis Rumia", contact: "Tomasz Kowal", email: "tomasz@motorumia.example" },
];
const who = (client: string) => {
  const c = CLIENTS.find((x) => x.name === client)!;
  return { name: c.contact, email: c.email };
};

const THREADS: DemoThread[] = [
  {
    box: "ivan@owoads.com", client: "Barowo", person: who("Barowo"), subject: "Oferta na styczeń, pytanie o budżet",
    messages: [
      {
        from: "us", ago: 2, at: "09:02", files: ["oferta-styczen.pdf"],
        text: "Dzień dobry Pani Marto,\n\nw załączniku propozycja na styczeń: kampania na wesela i eventy firmowe.\n\nPozdrawiam,",
        events: [["sent", 2, "09:02"], ["delivered", 2, "09:02"], ["opened", 2, "09:15"], ["opened", 2, "13:40"], ["clicked", 2, "13:41", "oferta-styczen.pdf"]],
      },
      {
        from: "client", ago: 1, at: "09:41",
        text: "Dzień dobry,\n\na czy w pakiecie styczniowym da się dodać jeszcze nagranie rolki z eventu? I jaki byłby wtedy budżet łącznie?\n\nPozdrawiam,\nMarta",
      },
    ],
  },
  {
    box: "artem@owoads.com", client: "Studio Fala", person: who("Studio Fala"), subject: "Kiedy możemy zacząć z kampanią?",
    messages: [
      { from: "client", ago: 0, at: "07:12", text: "Hej,\n\nmamy już zdjęcia, wysyłam link do folderu: https://dysk.example/fala-zdjecia\n\nKiedy możemy zacząć?\n\nPaweł" },
    ],
  },
  {
    box: "kontakt@owoads.com", client: null, person: { name: "Karolina Maj", email: "karolina@pracowniamaj.example" },
    subject: "Zapytanie o stronę i reklamy",
    messages: [
      { from: "client", ago: 0, at: "06:30", text: "Dzień dobry,\n\nprowadzę pracownię ceramiki w Sopocie. Szukam kogoś, kto zrobi stronę i ustawi reklamy na warsztaty. Czy możemy umówić rozmowę w przyszłym tygodniu?\n\nKarolina Maj" },
    ],
  },
  {
    box: "nikon@owoads.com", client: "Kwiaciarnia Lila", person: who("Kwiaciarnia Lila"), subject: "Oferta: strona + reklama", read: true,
    messages: [
      {
        from: "us", ago: 4, at: "11:20", text: "Cześć Anno,\n\nw załączniku oferta, zgodnie z rozmową. Zakres to strona i reklama na Dzień Kobiet.\n\nPozdrawiam,",
        events: [["sent", 4, "11:20"], ["delivered", 4, "11:20"], ["opened", 4, "11:48"], ["opened", 3, "08:05"], ["opened", 1, "19:22"]],
      },
    ],
  },
  {
    box: "artem@owoads.com", client: "Moto Serwis Rumia", person: who("Moto Serwis Rumia"), subject: "Przypomnienie o ofercie", read: true,
    messages: [
      { from: "us", ago: 0, at: "08:00", scheduledIn: 2, text: "Cześć Tomaszu,\n\nwracam do oferty z zeszłego tygodnia. Czy udało się na nią spojrzeć?\n\nPozdrawiam," },
    ],
  },
];

/** Рапорты за последние недели и месяцы, считая от сегодня: итоги в письме, источники отдельными PDF. Одна неделя пропущена, последний месяц не дошёл. */
function reportThreads(now: Date): DemoThread[] {
  const today = now.toISOString().slice(0, 10);
  const daysAgo = (day: string) => (Date.parse(today) - Date.parse(day)) / 86_400_000;
  const report = (client: string, person: DemoThread["person"], subject: string, sent: string, end: "opened" | "delivered" | "bounced"): DemoThread => {
    const ago = daysAgo(sent);
    const leads = 30 + (ago % 17);
    const price = 34 + (ago % 9);
    return {
      box: "raporty@owoads.com", client, person, subject, category: "report", read: true,
      messages: [{
        from: "us", ago, at: "07:00", bounced: end === "bounced", files: ["google-ads.pdf", "meta-ads.pdf", "organika.pdf", "google-search.pdf"],
        text: `Dzień dobry,\n\npodsumowanie ze wszystkich źródeł:\nWydatki łącznie: ${leads * price} zł\nCena leada: ${price} zł\nNowi klienci: ${Math.round(leads / 6)}\nZasięg organiczny: ${leads * 95} osób\nGoogle Search: ${leads * 4} kliknięć\n\nSzczegóły z każdego źródła są w plikach PDF.`,
        events: [
          ["sent", ago, "07:00"],
          ...(end === "bounced" ? [["bounced", ago, "07:01", "Adres nie istnieje"] as [string, number, string, string]] : [["delivered", ago, "07:01"] as [string, number, string]]),
          ...(end === "opened" ? [["opened", ago, "07:31"] as [string, number, string]] : []),
        ],
      }],
    };
  };
  const monday = addDays(today, -((now.getUTCDay() + 6) % 7));
  const weeks = [0, 1, 2, 4, 5, 6].map((n) => {
    const sent = addDays(monday, -7 * n);
    return report("Agent w Kapeluszu", who("Agent w Kapeluszu"), `Raport tygodniowy, ${periodLabel({ from: addDays(sent, -7), to: addDays(sent, -1) })}`, sent, n % 2 ? "delivered" : "opened");
  });
  const month = (n: number) => addMonths(`${today.slice(0, 7)}-01`, -n);
  const months = (client: string, person: DemoThread["person"], last: "opened" | "bounced", count: number) =>
    Array.from({ length: count }, (_, n) =>
      report(client, person, `Raport miesięczny, ${monthLabel(month(n + 1).slice(0, 7))}`, month(n), n ? "opened" : last));
  return [
    ...weeks,
    ...months("Studio Fala", { name: "Biuro Fala", email: "biuro@studiofala.example" }, "bounced", 3),
    ...months("Barowo", who("Barowo"), "opened", 2),
  ];
}

const time = (ago: number, at: string, now: Date) => {
  const d = new Date(now.getTime() - ago * 86_400_000);
  const iso = `${d.toISOString().slice(0, 10)}T${at}:00.000Z`;
  // «Сегодня утром» не должно оказаться в будущем, если скрипт запущен ночью.
  return Date.parse(iso) > now.getTime() ? new Date(now.getTime() - 5 * 60_000).toISOString() : iso;
};

export async function seedMailDemo(tx: Queryable, now = new Date()) {
  const org = (await one<{ id: string }>(tx, "select id from public.organizations where slug = 'owo-hub'"))!.id;
  const exists = await one(tx, "select 1 from hub.mail_threads where organization_id = $1 limit 1", [org]);
  if (exists) return false;
  await tx.query("update hub.mail_boxes set provider = 'demo' where organization_id = $1", [org]);

  const clientIds = new Map<string, string>();
  for (const c of CLIENTS) {
    const found =
      (await one<{ id: string }>(tx, "select id from hub.clients where organization_id = $1 and name = $2", [org, c.name])) ??
      (await one<{ id: string }>(tx, "insert into hub.clients (organization_id, name) values ($1, $2) returning id", [org, c.name]))!;
    clientIds.set(c.name, found.id);
    await tx.query(
      `insert into hub.client_contacts (organization_id, client_id, name, email)
       select $1, $2, $3, $4 where not exists
         (select 1 from hub.client_contacts where organization_id = $1 and client_id = $2 and email = $4)`,
      [org, found.id, c.contact, c.email],
    );
  }

  for (const th of [...THREADS, ...reportThreads(now)]) {
    const { id: threadId } = (await one<{ id: string }>(
      tx,
      `insert into hub.mail_threads (organization_id, box_id, client_id, subject, category)
       select $1, b.id, $3, $4, $5 from hub.mail_boxes b where b.organization_id = $1 and b.address = $2 returning id`,
      [org, th.box, th.client && clientIds.get(th.client), th.subject, th.category ?? "mail"],
    ))!;
    for (const [i, m] of th.messages.entries()) {
      const inbound = m.from === "client";
      const html = inbound ? "" : textToHtml(m.text);
      const partner = th.box.split("@")[0];
      const { id } = (await one<{ id: string }>(
        tx,
        `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_name, from_email, recipients,
                                        subject, body_html, body_text, sent_at, scheduled_at)
         values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $12) returning id`,
        [
          org, threadId, inbound ? "in" : "out",
          inbound ? "received" : m.scheduledIn ? "scheduled" : m.bounced ? "bounced" : "sent",
          inbound ? th.person.name : /^(nikon|ivan|artem)$/.test(partner) ? partner[0].toUpperCase() + partner.slice(1) : "",
          inbound ? th.person.email : th.box,
          JSON.stringify([inbound ? { name: "", email: th.box } : th.person]),
          i ? `Re: ${th.subject}` : th.subject,
          html, inbound ? m.text : htmlToText(html),
          m.scheduledIn ? null : time(m.ago, m.at, now),
          m.scheduledIn ? `${new Date(now.getTime() + m.scheduledIn * 86_400_000).toISOString().slice(0, 10)}T07:00:00Z` : null,
        ],
      ))!;
      for (const [type, ago, at, detail] of m.events ?? []) {
        await tx.query(
          "insert into hub.mail_events (organization_id, message_id, type, detail, at) values ($1, $2, $3, $4, $5)",
          [org, id, type, detail ?? "", time(ago, at, now)],
        );
      }
      for (const name of m.files ?? []) {
        const content = Buffer.from("%PDF-1.4\n% plik przykładowy\n");
        await tx.query(
          `insert into hub.mail_files (organization_id, message_id, name, mime, size, content)
           values ($1, $2, $3, 'application/pdf', $4, $5)`,
          [org, id, name, content.byteLength, content],
        );
      }
    }
    if (th.read) {
      await tx.query(
        `insert into hub.mail_reads (organization_id, thread_id, user_id)
         select organization_id, $2, user_id from hub.profiles where organization_id = $1 on conflict do nothing`,
        [org, threadId],
      );
    }
  }
  return true;
}
