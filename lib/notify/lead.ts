import { z } from "zod";

/** Общие типы и ссылки уведомлений (push, e-mail). */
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
