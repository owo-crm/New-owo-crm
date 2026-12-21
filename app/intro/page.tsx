import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { SplashPreview } from "./splash-preview";

export const metadata: Metadata = { title: t("splash.title"), robots: { index: false, follow: false } };

/**
 * /intro — animowany brand reveal OWO Ads (statyczny podgląd z sites/owoads/reveal → public/ads/reveal).
 * Poprzedni podgląd zaskórki: /intro?old=1, pełny ekran do nagrań: /intro?solo=short|extended.
 */
export default async function IntroPage({ searchParams }: PageProps<"/intro">) {
  const { solo, old } = await searchParams;
  const variant = solo === "short" || solo === "extended" ? solo : undefined;
  if (variant || old) return <SplashPreview solo={variant} />;
  return (
    <iframe
      src="/ads/reveal/index.html"
      title={t("splash.title")}
      className="fixed inset-0 h-dvh w-full border-0 bg-[#020210]"
      allow="autoplay"
    />
  );
}
