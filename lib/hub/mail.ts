import { z } from "zod";

/**
 * Письмо с кодом входа (Resend, тот же ключ, что у уведомлений). Уходит только на адрес
 * из списка доступа и только когда человек сам нажал «Wyślij kod».
 * Без настроенной почты: в разработке код пишется в консоль сервера, в продакшене — ошибка.
 */
export type MailConfig = {
  apiKey?: string;
  from?: string;
  apiUrl?: string;
  production: boolean;
};

export function mailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiKey: env.RESEND_API_KEY || undefined,
    from: env.HUB_EMAIL_FROM || env.NOTIFICATION_EMAIL_FROM || undefined,
    apiUrl: env.RESEND_API_URL || undefined,
    production: env.NODE_ENV === "production",
  };
}

export type SendResult = { status: "sent" } | { status: "logged" } | { status: "not_configured" } | { status: "failed" };

export function codeEmail(code: string) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return {
    subject: `Kod do OWO Hub: ${spaced}`,
    text: `Twój kod do OWO Hub: ${spaced}\n\nKod jest ważny 10 minut. Jeśli to nie Ty próbujesz się zalogować, zignoruj tę wiadomość.`,
    html: `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;background:#EDEDE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1C1C22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EDEDE8"><tr><td align="center" style="padding:48px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="font-size:15px;font-weight:600;color:#07070A;padding-bottom:32px">OWO Hub</td></tr>
<tr><td style="font-size:16px;line-height:26px;padding-bottom:16px">Twój kod logowania:</td></tr>
<tr><td style="font-size:40px;line-height:48px;font-weight:600;letter-spacing:6px;color:#07070A;padding-bottom:24px">${spaced}</td></tr>
<tr><td style="font-size:14px;line-height:22px;color:#4A4A55;border-top:1px solid #C4C4CC;padding-top:16px">Kod jest ważny 10 minut. Jeśli to nie Ty próbujesz się zalogować, zignoruj tę wiadomość.</td></tr>
</table></td></tr></table></body></html>`,
  };
}

export async function sendLoginCode(
  to: string,
  code: string,
  config: MailConfig,
  request: typeof fetch = globalThis.fetch,
): Promise<SendResult> {
  if (!config.apiKey || !config.from) {
    if (config.production) return { status: "not_configured" };
    console.info(`[hub] kod logowania dla ${to}: ${code}`);
    return { status: "logged" };
  }
  z.email().parse(to);
  const base = (config.apiUrl || "https://api.resend.com").replace(/\/$/, "");
  try {
    const response = await request(`${base}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [to], ...codeEmail(code) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error("[hub] resend", response.status);
      return { status: "failed" };
    }
    return { status: "sent" };
  } catch (error) {
    console.error("[hub] resend", (error as Error).message);
    return { status: "failed" };
  }
}
