"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Новые письма приходят в фоне: раз в минуту и при возврате во вкладку список обновляется сам. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && router.refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
