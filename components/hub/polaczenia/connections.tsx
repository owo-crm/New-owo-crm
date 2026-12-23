"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import type pl from "@/messages/pl.json";
import { disconnectGoogleAction } from "@/lib/hub/source-actions";
import type { PlatformState } from "@/lib/hub/sources";
import { Modal, useToast } from "../ui";

type Copy = (typeof pl)["hub"]["connections"];
type UiCopy = (typeof pl)["hub"]["ui"];

/** Одна платформа: работает ли вход и какие аккаунты он видит. Без state = ещё спрашиваем. */
export function ConnectionCard({
  title,
  copy,
  state,
  text,
  empty,
  action,
}: {
  title: string;
  copy: Copy;
  state?: PlatformState;
  text?: string;
  empty?: string;
  action?: ReactNode;
}) {
  const [label, tone] = !state
    ? [copy.status.checking, undefined]
    : state.error
      ? [copy.status.error, "urgent"]
      : state.connected
        ? [copy.status.ok, "ok"]
        : [copy.status.off, "hold"];
  return (
    <section aria-label={title} aria-busy={!state} className="hub-card p-4 md:p-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="hub-h text-[18px]">{title}</h2>
        <span className="hub-chip" data-tone={tone}>
          {label}
        </span>
      </div>
      {text && <p className="mt-1 max-w-[58ch] break-words text-ink-soft">{text}</p>}
      {state?.error && <p className="hub-error break-words">{state.error}</p>}
      {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
      {state?.connected &&
        (state.items.length ? (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {state.items.map((item) => (
              <li key={item.externalId} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.name}</span>
                  <span className="block truncate text-[12.5px] text-ink-faint">{item.externalId}</span>
                </span>
                {item.clientId ? (
                  <Link href={`/klienci/${item.clientId}`} className="hub-btn hub-btn-ghost -mr-3 max-w-[45%]">
                    <span className="truncate">{item.clientName}</span>
                  </Link>
                ) : (
                  <span className="text-[13px] text-ink-faint">{copy.free}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-ink-soft">{empty}</p>
        ))}
    </section>
  );
}

export function GoogleButtons({ connected, copy, ui }: { connected: boolean; copy: Copy; ui: UiCopy }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const disconnect = () =>
    start(async () => {
      const res = await disconnectGoogleAction().catch(() => ({ ok: false as const, error: ui.failed }));
      setAsking(false);
      toast(res.ok ? copy.google.disconnected : res.error);
    });
  return (
    <>
      {/* Обычная ссылка: переход уводит на Google, заранее загружать его нельзя. */}
      <a href="/polaczenia/google/start" className={`hub-btn ${connected ? "" : "hub-btn-pri"}`}>
        {connected ? copy.google.reconnect : copy.google.connect}
      </a>
      {connected && (
        <button type="button" className="hub-btn hub-btn-ghost hub-btn-danger" onClick={() => setAsking(true)}>
          {copy.google.disconnect}
        </button>
      )}
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title={copy.google.disconnectTitle}
        closeLabel={ui.close}
        width={440}
        footer={
          <>
            <button type="button" className="hub-btn hub-btn-ghost ml-auto" onClick={() => setAsking(false)}>
              {ui.cancel}
            </button>
            <button type="button" className="hub-btn hub-btn-danger" disabled={pending} onClick={disconnect}>
              {copy.google.disconnect}
            </button>
          </>
        }
      >
        <p>{copy.google.disconnectText}</p>
      </Modal>
    </>
  );
}
