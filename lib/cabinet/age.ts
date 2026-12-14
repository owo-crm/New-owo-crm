/** „2 h temu”, „3 dni temu” — wiek zgłoszenia w liście leadów. */
export function ageText(iso: string, now = Date.now()) {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (min < 60) return min < 2 ? "przed chwilą" : `${min} min temu`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h temu`;
  const d = Math.floor(h / 24);
  return d === 1 ? "wczoraj" : `${d} dni temu`;
}

/** Lead nowy bez kontaktu od ponad 2 godzin — „czeka na oddzwonienie”. */
export function isWaiting(stageKey: string, iso: string, now = Date.now()) {
  return stageKey === "new" && now - Date.parse(iso) > 2 * 3600 * 1000;
}
