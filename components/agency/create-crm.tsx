"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/ui/picker";
import { createClientCrmAction } from "@/lib/agency/crm-actions";
import { PRESETS, PRESET_KEYS } from "@/lib/presets";
import { t } from "@/lib/i18n";

/** Klient nie ma CRM: wybierz branżę i utwórz kabinet (wszystkie moduły, bez cen). */
export function CreateCrmWizard({ clientId }: { clientId: string }) {
  const [preset, setPreset] = useState<string>(
    PRESET_KEYS.find((k) => k !== "agency") ?? PRESET_KEYS[0],
  );
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="grid gap-3" data-testid="crm-wizard">
      <p className="text-sm font-semibold">{t("agency.crm.title")}</p>
      <label className="grid gap-1.5 text-sm font-semibold">
        {t("agency.crm.preset")}
        <Picker
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
          aria-label={t("agency.crm.preset")}
        >
          {PRESET_KEYS.filter((k) => k !== "agency").map((k) => (
            <option key={k} value={k}>
              {t(PRESETS[k].labelKey)}
            </option>
          ))}
        </Picker>
      </label>
      {error ? <p className="text-urgent text-sm">{error}</p> : null}
      <Button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createClientCrmAction(clientId, preset);
            if (r.error) setError(r.error);
          })
        }
      >
        {t("agency.crm.create")}
      </Button>
    </div>
  );
}
