import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { SplashPreview } from "./splash-preview";

export const metadata: Metadata = { title: t("splash.title"), robots: { index: false, follow: false } };

/** Изолированный предпросмотр заставки OWO Ads. Интерфейс приложения не меняется. */
export default function IntroPage() {
  return <SplashPreview />;
}
