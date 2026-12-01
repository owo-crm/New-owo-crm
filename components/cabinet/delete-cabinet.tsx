"use client";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteCabinetAction } from "@/lib/organizations/delete-actions";
import { t } from "@/lib/i18n";

/** Usuń kabinet: trzeba wpisać jego dokładną nazwę. Wszystkie dane kabinetu znikają bezpowrotnie. */
export function DeleteCabinetButton({
  orgId,
  orgName,
  label,
  className,
}: {
  orgId: string;
  orgName: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "text-ink-faint hover:text-urgent inline-flex items-center gap-1.5 text-[12.5px] underline"
        }
      >
        <Trash2 className="size-3.5" aria-hidden />
        {label ?? t("cab.cabinetDelete.button")}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40"
          onClick={() => setOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("cab.cabinetDelete.title", { name: orgName })}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface grid w-full max-w-md gap-3 rounded-2xl p-5 shadow-[var(--shadow-pop)]"
          >
            <h2 className="font-serif text-[20px] font-semibold">
              {t("cab.cabinetDelete.title", { name: orgName })}
            </h2>
            <p className="text-ink-soft text-[13.5px]">{t("cab.cabinetDelete.text")}</p>
            <label className="text-ink-soft grid gap-1 text-[12.5px] font-semibold">
              {t("cab.cabinetDelete.type", { name: orgName })}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border-line-strong bg-surface h-10 rounded-[11px] border px-3 text-[14px] font-normal"
                autoFocus
              />
            </label>
            {error ? (
              <p role="alert" className="text-urgent text-[13px]">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button
                className="bg-urgent text-white"
                disabled={pending || name.trim() !== orgName}
                onClick={() =>
                  start(async () => {
                    const r = await deleteCabinetAction(orgId, name);
                    if (r?.error) setError(r.error);
                  })
                }
              >
                {t("cab.cabinetDelete.confirm")}
              </Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t("cab.cancel")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
