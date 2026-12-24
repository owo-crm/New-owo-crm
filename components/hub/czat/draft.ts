"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Недописанное сообщение каждого канала: не теряется при переходе и перезагрузке. Правка живёт только в памяти. */
const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const storageKey = (key: string) => `hub-czat:${key}`;
const saved = (key: string) => !key.startsWith("edit:");

function read(key: string) {
  const known = memory.get(key);
  if (known !== undefined) return known;
  let text = "";
  try {
    if (saved(key)) text = localStorage.getItem(storageKey(key)) ?? "";
  } catch {
    // Хранилище закрыто настройками браузера: черновик просто не переживёт перезагрузку.
  }
  memory.set(key, text);
  return text;
}
export function setDraft(key: string, text: string) {
  memory.set(key, text);
  try {
    if (saved(key)) {
      if (text) localStorage.setItem(storageKey(key), text);
      else localStorage.removeItem(storageKey(key));
    }
  } catch {
    // См. read.
  }
  listeners.forEach((fn) => fn());
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export function useDraft(key: string) {
  const text = useSyncExternalStore(subscribe, () => read(key), () => "");
  return [text, useCallback((next: string) => setDraft(key, next), [key])] as const;
}
