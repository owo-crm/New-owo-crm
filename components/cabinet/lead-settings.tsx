"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/ui/picker";
import { saveLeadSettingsAction } from "@/lib/agency/actions";
import { parseMoneyField } from "@/lib/agency/schemas";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type LeadSettings = {
  contactName: string;
  referredBy: string;
  serviceIds: string[];
  budgetGrosze: number | null;
  note: string;
  services: { id: string; name: string; system_key: "crm" | "ads" | null }[];
  members: { userId: string; name: string }[];
};

const input =
  "border-line-strong bg-surface h-10 w-full rounded-[11px] border px-3 text-[13.5px] focus:border-accent focus:outline-none";

/** «Ustawienia» leada agencji: osoba kontaktowa, kto przyprowadził, usługi i budżet (dawny kreator, krok po kroku). */
export function LeadSettingsDialog({
  leadId,
  settings,
  onClose,
  onSaved,
}: {
  leadId: string;
  settings: LeadSettings;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [contact, setContact] = useState(settings.contactName);
  const [referred, setReferred] = useState(settings.referredBy);
  const [picked, setPicked] = useState(settings.serviceIds);
  const [budget, setBudget] = useState(
    settings.budgetGrosze != null ? String(settings.budgetGrosze / 100) : "",
  );
  const [note, setNote] = useState(settings.note);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const ads = settings.services.find((s) => s.system_key === "ads");
  const adsPicked = ads ? picked.includes(ads.id) : false;
  const toggle = (id: string) =>
    setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={t("cab.leadSettings")}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface grid max-h-[90dvh] w-full max-w-md gap-3 overflow-auto rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          const money = adsPicked && budget.trim() ? parseMoneyField(budget) : null;
          if (money !== null && Number.isNaN(money)) return setError(t("agency.errors.invalid"));
          start(async () => {
            const r = await saveLeadSettingsAction(leadId, {
              referredBy: referred || null,
              contactName: contact.trim() || null,
              monthlyBudgetGrosze: money,
              note: note.trim() || null,
              serviceIds: picked,
            });
            if (r.error) setError(r.error);
            else onSaved();
          });
        }}
      >
        <h2 className="font-serif text-[20px] font-semibold">{t("cab.leadSettings")}</h2>
        <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
          {t("cab.contactName")}
          <input
            className={input}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={200}
          />
        </label>
        <div className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
          {t("cab.referredBy")}
          <Picker
            value={referred}
            onChange={(e) => setReferred(e.target.value)}
            aria-label={t("cab.referredBy")}
          >
            <option value="">{t("cab.nobody")}</option>
            {settings.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Picker>
        </div>
        <div className="grid gap-1.5">
          <p className="text-ink-soft text-[12.5px] font-semibold">{t("cab.servicesPick")}</p>
          <div className="flex flex-wrap gap-2">
            {settings.services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(s.id)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold",
                    on
                      ? "border-ink bg-ink text-bg"
                      : "border-line-strong bg-surface hover:border-ink",
                  )}
                >
                  {on ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>
        {adsPicked ? (
          <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
            {t("cab.monthlyBudget")}
            <input
              className={input}
              inputMode="decimal"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
        ) : null}
        <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
          {t("cab.note")}
          <textarea
            className="border-line-strong bg-surface min-h-20 rounded-[11px] border p-3 text-[13.5px] font-normal"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
          />
        </label>
        {error ? (
          <p role="alert" className="text-urgent text-[13px]">
            {error}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {t("cab.save")}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("cab.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
