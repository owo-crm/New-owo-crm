"use client";

import { useEffect, useState } from "react";
import { OwoSplash } from "@/components/brand/owo-splash";
import { shouldShowSplash } from "@/lib/brand/splash-timeline";

/**
 * Обёртка для подключения заставки в приложение (пока НИГДЕ не подключена).
 * Место интеграции: app/(app)/layout.tsx — layout в App Router не пересоздаётся при переходах,
 * а sessionStorage не даёт показать заставку повторно после перезагрузки в том же запуске.
 */
export function SplashGate() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const storage = typeof window !== "undefined" ? window.sessionStorage : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- решение принимается только на клиенте после гидрации
    if (shouldShowSplash(storage)) setShow(true);
  }, []);
  return show ? <OwoSplash onDone={() => setShow(false)} /> : null;
}
