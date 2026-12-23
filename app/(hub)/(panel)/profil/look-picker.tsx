"use client";

import { useState, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { currentTheme, setHubPalette, setHubTheme, watchTheme } from "@/components/hub/look";
import { HUB_PALETTES, PALETTE_SWATCHES, type HubLook } from "@/lib/hub/look";

const NAMES = { adam: "Adam", mono: "Mono", pastel: "Pastel", ocean: "Ocean", sage: "Sage" };

/** Тема и палитра Hub: меняются сразу, без кнопки «Zapisz». */
export function LookPicker({
  initial,
  copy,
}: {
  initial: HubLook;
  copy: { theme: string; light: string; dark: string; palette: string };
}) {
  // Тему меняют и в доке, поэтому она читается с самой страницы.
  const theme = useSyncExternalStore(watchTheme, currentTheme, () => initial.theme);
  const [palette, setPalette] = useState(initial.palette);
  const option = (on: boolean) =>
    `flex h-11 cursor-pointer items-center gap-2.5 rounded-[13px] px-3 font-semibold transition-[background-color,box-shadow] duration-150 ${
      on
        ? "bg-[var(--glass-3)] shadow-[inset_0_0_0_1.5px_var(--ink)]"
        : "bg-[var(--glass-2)] shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-[var(--glass-3)]"
    }`;
  return (
    <div className="mt-5 flex flex-wrap gap-x-10 gap-y-5">
      <div role="group" aria-label={copy.theme}>
        <p className="hub-label">{copy.theme}</p>
        <div className="flex gap-2">
          {(["light", "dark"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={theme === id}
              onClick={(e) => theme !== id && setHubTheme(id, e.currentTarget)}
              className={option(theme === id)}
            >
              {id === "light" ? <Sun size={17} strokeWidth={1.75} /> : <Moon size={17} strokeWidth={1.75} />}
              {copy[id]}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label={copy.palette}>
        <p className="hub-label">{copy.palette}</p>
        <div className="flex flex-wrap gap-2">
          {HUB_PALETTES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={palette === id}
              onClick={() => {
                setPalette(id);
                setHubPalette(id);
              }}
              className={option(palette === id)}
            >
              <span aria-hidden className="grid size-6 grid-cols-2 overflow-hidden rounded-[7px] outline outline-black/10">
                {PALETTE_SWATCHES[id].map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              {NAMES[id]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
