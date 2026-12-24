import { getDb } from "@/lib/db";
import { runReportAuto } from "../raporty/auto";
import { runMailQueue } from "./delivery";
import { syncSystemMail } from "./system";
import { syncZoho } from "./sync";
import { zohoConfigured } from "./zoho";

/**
 * Почта Hub в фоне, раз в минуту: отложенные письма, приём из Zoho, журнал Resend.
 * Отдельно от уведомлений: долгая загрузка писем не задержит напоминания.
 */
const state = globalThis as typeof globalThis & { __hubMail?: NodeJS.Timeout };

export function startHubMailWorker() {
  if (state.__hubMail || process.env.NOTIFICATION_WORKER === "off") return;
  const once = (name: string, work: () => Promise<unknown>) => {
    let running = false;
    return async () => {
      if (running) return;
      running = true;
      await work().catch((error) => console.error(`[hub-mail] ${name}`, (error as Error).message));
      running = false;
    };
  };
  const jobs = [
    // Каждое дело со своим флагом: приём писем не задерживает отправку по времени.
    once("kolejka", async () => zohoConfigured(process.env) && runMailQueue(getDb(), process.env)),
    once("zoho", async () => zohoConfigured(process.env) && syncZoho(getDb(), process.env)),
    once("resend", () => syncSystemMail(getDb(), process.env)),
    // Уходит только клиентам, у которых партнёр сам включил рассылку (report_auto_by).
    once("raporty", () => runReportAuto(getDb(), process.env)),
  ];
  const tick = () => jobs.forEach((job) => void job());
  state.__hubMail = setInterval(tick, 60_000);
  state.__hubMail.unref?.();
  setTimeout(tick, 8_000).unref?.();
}
