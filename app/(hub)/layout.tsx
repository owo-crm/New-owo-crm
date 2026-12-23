import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { PALETTE_COOKIE, THEME_COOKIE, parseLook } from "@/lib/hub/look";
import { generalSans } from "../fonts";
import "./hub.css";

/** OWO Hub: внутренняя система партнёров OWO Ads на owocrm.com (решение 071). Вид из CRM Адама (072). */
export const metadata: Metadata = {
  title: { default: "OWO Hub", template: "%s · OWO Hub" },
  robots: { index: false, follow: false },
};

const readLook = async () => {
  const store = await cookies();
  return parseLook(store.get(THEME_COOKIE)?.value, store.get(PALETTE_COOKIE)?.value);
};

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await readLook();
  return { themeColor: theme === "dark" ? "#12100f" : "#f6f4f0", colorScheme: theme };
}

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const { theme, palette } = await readLook();
  return (
    <div
      data-theme={theme}
      data-palette={palette}
      className={`hub ${generalSans.variable} relative isolate min-h-dvh text-ink`}
    >
      <div aria-hidden className="hub-mesh">
        <i />
        <i />
        <i />
      </div>
      {children}
    </div>
  );
}
