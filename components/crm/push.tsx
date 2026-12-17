"use client";
import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { subscribePush, unsubscribePush } from "@/lib/notify/push-actions";
import { useLook } from "./shell";

/** Уведомления о новых лидах на этом телефоне (в приложении AWK и в браузере). */
export function PushToggle({ publicKey, ready }: { publicKey: string; ready: boolean }) {
  const { toast } = useLook();
  const [on, setOn] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  // Не useTransition: зависший системный запрос не должен блокировать переходы по вкладкам.
  const start = (fn: () => Promise<unknown>) => {
    setPending(true);
    void fn().finally(() => setPending(false));
  };
  const within = <T,>(p: Promise<T>, ms = 20000) =>
    Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker
      .getRegistration("/")
      .then((r) => r?.pushManager.getSubscription())
      .then((s) => setOn(Boolean(s) && Notification.permission === "granted"))
      .catch(() => setOn(false));
  }, [supported]);

  const enable = () =>
    start(async () => {
      try {
        if ((await within(Notification.requestPermission())) !== "granted") return toast("Powiadomienia są zablokowane w ustawieniach telefonu.");
        await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const reg = await within(navigator.serviceWorker.ready);
        const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
        const sub = (await reg.pushManager.getSubscription()) ?? (await within(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })));
        const res = await subscribePush(sub.toJSON());
        if (res.error) return toast(res.error);
        setOn(true);
        toast("Powiadomienia włączone");
      } catch {
        toast("Nie udało się włączyć powiadomień.");
      }
    });
  const disable = () =>
    start(async () => {
      const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (sub) {
        await unsubscribePush(sub.endpoint);
        await sub.unsubscribe();
      }
      setOn(false);
      toast("Powiadomienia wyłączone");
    });

  if (!supported) return <p className="cb-muted text-[13px]">Ta przeglądarka nie obsługuje powiadomień.</p>;
  if (!ready || !publicKey) return <p className="cb-muted text-[13px]">Powiadomienia nie są jeszcze skonfigurowane na serwerze.</p>;
  return on ? (
    <button type="button" className="cb-btn" disabled={pending} onClick={disable}><BellOff size={16} aria-hidden="true" />Wyłącz</button>
  ) : (
    <button type="button" className="cb-btn cb-btn-ink" disabled={pending || on === null} onClick={enable}><Bell size={16} aria-hidden="true" />Włącz powiadomienia</button>
  );
}
