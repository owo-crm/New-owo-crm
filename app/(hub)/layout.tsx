import type { Metadata, Viewport } from "next";
import { generalSans } from "../fonts";
import "./hub.css";

/** OWO Hub: внутренняя система партнёров OWO Ads на owocrm.com (решение 071). Всегда тёмная тема. */
export const metadata: Metadata = {
  title: { default: "OWO Hub", template: "%s · OWO Hub" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#09090C", colorScheme: "dark" };

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return <div className={`hub ${generalSans.variable} min-h-dvh bg-bg text-ink`}>{children}</div>;
}
