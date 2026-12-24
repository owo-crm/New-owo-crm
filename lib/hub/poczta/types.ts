import { z } from "zod";
import { MAX_BODY } from "./html.ts";

export const FOLDERS = ["wszystkie", "odpowiedz", "wyslane", "zaplanowane", "szkice", "raporty", "powiadomienia", "odbite"] as const;
export type Folder = (typeof FOLDERS)[number];
export const FILTERS = ["wszystkie", "nieprzeczytane", "klienci"] as const;
export type Filter = (typeof FILTERS)[number];

export type Person = { name: string; email: string };
export type BoxKind = "personal" | "shared" | "system";
export type MailBox = {
  id: string; address: string; kind: BoxKind; provider: "none" | "demo" | "zoho" | "resend" | "group"; unread: number;
  /** auth: нужно подключить заново. sync: сервис временно не отвечает. */
  problem: "" | "auth" | "sync"; syncedAt: string | null; connectedBy: string | null;
};
/** Почему письмо не ушло. unknown: связь оборвалась посреди отправки, оно могло дойти. */
export type SendError = "auth" | "rejected" | "failed" | "unknown";
export type Counts = Partial<Record<Folder, number>>;
export type MailFile = { id: string; name: string; mime: string; size: number };

export type ThreadRow = {
  id: string;
  subject: string;
  category: "mail" | "report" | "notification";
  boxId: string;
  clientId: string | null;
  clientName: string | null;
  /** Кто взял письмо («Biorę to»), null = никто. */
  assigneeId: string | null;
  unread: boolean;
  /** Последнее слово за клиентом, и письмо не отмечено «не требует ответа». */
  waiting: boolean;
  messageId: string;
  direction: "in" | "out";
  status: "received" | "draft" | "scheduled" | "sent" | "bounced";
  fromName: string;
  fromEmail: string;
  recipients: Person[];
  snippet: string;
  at: string;
  opened: number;
  delivered: boolean;
  sendError: SendError | "";
};

export type MailEvent = {
  type: "sent" | "delivered" | "opened" | "clicked" | "bounced"; detail: string; at: string;
  /** Время неизвестно: узнали о событии позже. */
  approx: boolean;
};

export type MailMessage = {
  id: string;
  direction: "in" | "out";
  status: ThreadRow["status"];
  fromName: string;
  fromEmail: string;
  recipients: Person[];
  subject: string;
  bodyHtml: string;
  bodyText: string;
  authorId: string | null;
  track: boolean;
  sentAt: string | null;
  scheduledAt: string | null;
  sendError: SendError | "";
  files: MailFile[];
  events: MailEvent[];
};

export type Thread = {
  id: string;
  subject: string;
  category: ThreadRow["category"];
  boxId: string;
  clientId: string | null;
  assigneeId: string | null;
  waiting: boolean;
  closed: boolean;
  messages: MailMessage[];
};

export const TEMPLATE_CATEGORIES = ["offer", "followup", "onboarding", "report", "other"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];
export type MailTemplate = { id: string; name: string; category: TemplateCategory; subject: string; bodyHtml: string };

export const templateSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(80),
  category: z.enum(TEMPLATE_CATEGORIES),
  subject: z.string().trim().max(200),
  bodyHtml: z.string().max(MAX_BODY),
});
export type TemplateInput = z.infer<typeof templateSchema>;

/** Черновик из редактора. id и threadId создаёт браузер: повторное автосохранение не делает копий. */
export const draftSchema = z.object({
  id: z.uuid(),
  threadId: z.uuid(),
  boxId: z.uuid(),
  clientId: z.uuid().nullable(),
  recipients: z.array(z.object({ name: z.string().trim().max(200), email: z.string().trim().toLowerCase().max(254) })).max(20),
  subject: z.string().trim().max(500),
  bodyHtml: z.string().max(MAX_BODY),
  track: z.boolean(),
  fileIds: z.array(z.uuid()).max(20),
});
export type DraftInput = z.infer<typeof draftSchema>;

export const MAX_FILE = 10 * 1024 * 1024;
export const INLINE_IMAGES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/** «Marta Wiśniewska <marta@firma.pl>, biuro@firma.pl» → адресаты. Непонятное возвращается в invalid. */
export function parseRecipients(text: string): { people: Person[]; invalid: string[] } {
  const people: Person[] = [];
  const invalid: string[] = [];
  for (const part of text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^(.*?)<([^<>]+)>$/.exec(part);
    const email = (m ? m[2] : part).trim().toLowerCase();
    if (!z.email().safeParse(email).success) invalid.push(part);
    else if (!people.some((p) => p.email === email)) people.push({ name: m ? m[1].trim().replace(/^"|"$/g, "") : "", email });
  }
  return { people, invalid };
}
export const formatRecipients = (people: Person[]) =>
  people.map((p) => (p.name ? `${p.name} <${p.email}>` : p.email)).join(", ");

export const replySubject = (subject: string) => (/^re:/i.test(subject) ? subject : `Re: ${subject}`);
