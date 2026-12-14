"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { closeLead } from "@/lib/realestate/close";
import { t, type MessageKey } from "@/lib/i18n";

const LOST_REASONS = [
  "Kupił gdzie indziej",
  "Brak zdolności kredytowej",
  "Za wysoka cena",
  "Zrezygnował z zakupu",
  "Brak kontaktu",
  "Inny powód",
];

/** Zamknięcie leada: sukces (prowizja), utracony (powód) albo wznowienie zamkniętego. */
export function CloseLead({
  leadId,
  closedKind,
}: {
  leadId: string;
  closedKind: "won" | "lost" | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"won" | "lost" | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (outcome: "won" | "lost" | "reopen", reason?: string, valueZl?: number) =>
    start(async () => {
      const r = await closeLead({ id: leadId, outcome, reason, valueZl });
      if (r.error) return setError(r.error);
      setError("");
      setMode(null);
      router.refresh();
    });
  const label = (k: string) => t(k as MessageKey);
  const box = "bg-surface border-line rounded-[18px] border p-[22px]";
  return (
    <section className={box} aria-label={label("props.close.title")}>
      <p className="text-ink-faint text-[11px] font-semibold tracking-[0.12em] uppercase">
        {label("props.close.title")}
      </p>
      {closedKind ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-3 w-full"
          disabled={pending}
          onClick={() => run("reopen")}
        >
          <RotateCcw className="size-4" aria-hidden />
          {label("props.close.reopen")}
        </Button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button type="button" onClick={() => setMode("won")}>
            <CheckCircle2 className="size-4" aria-hidden />
            {label("props.close.won")}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setMode("lost")}>
            <XCircle className="size-4" aria-hidden />
            {label("props.close.lost")}
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-urgent mt-2 text-[13px]">
          {error}
        </p>
      ) : null}
      {mode ? (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
          onClick={() => setMode(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={label(mode === "won" ? "props.close.wonTitle" : "props.close.lostTitle")}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface grid max-h-[90dvh] w-full max-w-md gap-3 overflow-auto rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const reason = String(f.get("reason") ?? "").trim() || undefined;
              const raw = String(f.get("value") ?? "")
                .replace(/\s/g, "")
                .replace(",", ".");
              const value = raw ? Number(raw) : undefined;
              if (value !== undefined && !Number.isFinite(value))
                return setError(t("leads.invalidMoney"));
              run(mode, reason, value);
            }}
          >
            <h2 className="font-serif text-[20px] font-semibold">
              {label(mode === "won" ? "props.close.wonTitle" : "props.close.lostTitle")}
            </h2>
            {mode === "lost" ? (
              <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
                {label("props.close.reason")}
                <select
                  name="reason"
                  className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[13.5px] font-normal"
                >
                  {LOST_REASONS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
                  {label("props.close.value")}
                  <input
                    name="value"
                    inputMode="decimal"
                    placeholder="np. 12 000"
                    className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[13.5px] font-normal"
                  />
                </label>
                <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
                  {label("props.close.note")}
                  <input
                    name="reason"
                    maxLength={200}
                    className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[13.5px] font-normal"
                  />
                </label>
              </>
            )}
            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {label("props.close.confirm")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setMode(null)}>
                {label("cab.cancel")}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
