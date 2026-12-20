import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { SplashPreview } from "./splash-preview";

export const metadata: Metadata = { title: t("splash.title"), robots: { index: false, follow: false } };

/** Изолированный предпросмотр заставки OWO Ads. Интерфейс приложения не меняется. */
export default async function IntroPage({ searchParams }: PageProps<"/intro">) {
  // ?solo=short|extended — заставка на весь экран без панели (для записи видео).
  const { solo } = await searchParams;
  const variant = solo === "short" || solo === "extended" ? solo : undefined;
  return <SplashPreview solo={variant} />;
}
