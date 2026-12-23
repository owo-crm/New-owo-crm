import type { Filter, Folder } from "./types.ts";

/** Состояние страницы «Poczta» целиком живёт в адресе: ссылку можно открыть или послать. */
export type ListState = { folder: Folder; boxId?: string; filter: Filter; q: string; limit: number; threadId?: string };

export function listHref(state: ListState, patch: Partial<ListState>) {
  const s = { ...state, ...patch };
  const p = new URLSearchParams();
  if (s.boxId) p.set("s", s.boxId);
  else if (s.folder !== "wszystkie") p.set("f", s.folder);
  if (s.filter !== "wszystkie") p.set("filtr", s.filter);
  if (s.q) p.set("q", s.q);
  if (s.limit > 60) p.set("n", String(s.limit));
  if (s.threadId) p.set("w", s.threadId);
  const query = p.toString();
  return query ? `/poczta?${query}` : "/poczta";
}
