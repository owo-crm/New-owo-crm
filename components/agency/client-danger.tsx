"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteClientAction, setClientStatusLostAction } from "@/lib/agency/actions";
import { t } from "@/lib/i18n";

/** Na stronie klienta: oznacz jako utraconego albo usuń (klient ze zleceniami nie jest usuwany). */
export function ClientDanger({
  clientId,
  name,
  lost,
}: {
  clientId: string;
  name: string;
  lost: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="grid gap-2">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setClientStatusLostAction(clientId, !lost);
            if (r.error) setError(r.error);
            else {
              setError("");
              router.refresh();
            }
          })
        }
      >
        {t(lost ? "cab.restoreClient" : "cab.markLost")}
      </Button>
      {error && !confirm ? (
        <p role="alert" className="text-urgent text-[13px]">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => setConfirm(true)}
        className="text-ink-faint hover:text-urgent justify-self-start text-[12.5px] underline"
      >
        {t("cab.delete")}
      </button>
      {confirm ? (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-black/40"
          onClick={() => setConfirm(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("cab.deleteTitle", { name })}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface grid w-full max-w-sm gap-3 rounded-2xl p-5 shadow-[var(--shadow-pop)]"
          >
            <h2 className="font-serif text-[20px] font-semibold">
              {t("cab.deleteTitle", { name })}
            </h2>
            <p className="text-ink-soft text-[13.5px]">{t("cab.deleteText")}</p>
            {error ? (
              <p role="alert" className="text-urgent text-[13px]">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button
                className="bg-urgent text-white"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteClientAction(clientId);
                    if (r?.error) setError(r.error);
                  })
                }
              >
                {t("cab.deleteConfirm")}
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                {t("cab.cancel")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
