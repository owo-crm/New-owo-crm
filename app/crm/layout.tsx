import type { Metadata } from "next";

/** Новая CRM Адама: agentwkapeluszu.pl/crm (скрытый раздел, не индексируется). */
export const metadata: Metadata = {
  title: { default: "CRM", template: "%s · CRM · AWK" },
  robots: { index: false, follow: false },
  manifest: "/crm/manifest.webmanifest",
  icons: { icon: "/crm-icon-192.png", apple: "/crm-icon-192.png" },
};

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return children;
}
