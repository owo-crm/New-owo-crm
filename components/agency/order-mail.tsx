"use client";
import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { Card } from "@/components/app-shell/page";
import { Button } from "@/components/ui/button";
import { sendChatAction } from "@/lib/mail/chat-actions";
import { formatMoney } from "@/lib/finance/money";
import { t } from "@/lib/i18n";

type Item = { title: string; amountGrosze: number };

/** Podsumowanie zlecenia dla klienta: usługi, ceny, suma, termin. Wysyłka dopiero po kliknięciu «Wyślij». */
export function OrderMailPanel({
  title,
  month,
  items,
  totalGrosze,
  dueDate,
  adBudgetGrosze,
  clientEmail,
  leadId,
}: {
  title: string;
  month: string;
  items: Item[];
  totalGrosze: number;
  dueDate: string | null;
  adBudgetGrosze: number;
  clientEmail: string | null;
  leadId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const lines = items.length > 0 ? items : [{ title, amountGrosze: totalGrosze }];
  const initial = [
    t("agency.mail.intro", { title, month }),
    "",
    t("agency.mail.scope"),
    ...lines.map((i) => `• ${i.title} — ${formatMoney(i.amountGrosze)}`),
    "",
    t("agency.mail.total", { amount: formatMoney(totalGrosze) }),
    ...(dueDate ? [t("agency.mail.due", { date: dueDate.split("-").reverse().join(".") })] : []),
    ...(adBudgetGrosze > 0
      ? ["", t("agency.mail.ads", { amount: formatMoney(adBudgetGrosze) })]
      : []),
    "",
    t("agency.mail.outro"),
  ].join("\n");
  const [subject, setSubject] = useState(t("agency.mail.subjectDefault", { title }));
  const [body, setBody] = useState(initial);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok?: string; error?: string }>({});
  const [operationId] = useState(() => crypto.randomUUID());
  const can = Boolean(clientEmail);

  return (
    <Card title={t("agency.mail.title")}>
      {!open ? (
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          <Mail />
          {t("agency.mail.send")}
        </Button>
      ) : (
        <div className="grid gap-3">
          <p className="text-ink-soft -mt-1 text-[13px]">{t("agency.mail.hint")}</p>
          {can ? (
            <p className="text-[13.5px]">
              <span className="text-ink-faint">{t("agency.mail.to")}: </span>
              <b>{clientEmail}</b>
            </p>
          ) : (
            <p role="alert" className="text-urgent text-[13px]">
              {t("agency.mail.noEmail")}
            </p>
          )}
          <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
            {t("agency.mail.subject")}
            <input
              className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[13.5px] font-normal"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={200}
            />
          </label>
          <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
            {t("agency.mail.body")}
            <textarea
              className="border-line-strong bg-surface min-h-64 rounded-[11px] border p-3 text-[13.5px] font-normal"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={20000}
            />
          </label>
          {result.error ? (
            <p role="alert" className="text-urgent text-[13px]">
              {result.error}
            </p>
          ) : null}
          {result.ok ? (
            <p role="status" className="text-ok text-[13px]">
              {result.ok}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={pending || !can || Boolean(result.ok)}
              onClick={() =>
                start(async () => {
                  const r = await sendChatAction({
                    operationId,
                    ...(leadId ? { leadId } : { to: clientEmail }),
                    subject,
                    heading2: title.slice(0, 60),
                    text: body,
                  });
                  if (r.status === "sent")
                    setResult({ ok: t("agency.mail.sent", { email: clientEmail ?? "" }) });
                  else
                    setResult({ error: ("text" in r && r.text) || t("mail.errors.send_failed") });
                })
              }
            >
              {pending ? t("agency.mail.sending") : t("agency.mail.go")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("agency.mail.close")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
