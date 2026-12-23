/** Дни календаря строками «ГГГГ-ММ-ДД»: без часов и часовых поясов. */
const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (day: string, n: number) => iso(utc(day) + n * DAY);

/** Тот же день через n месяцев; 31 января + 1 → 28 февраля. */
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return iso(Date.UTC(y, m - 1 + n, Math.min(d, last)));
}

/** Шесть недель с понедельника, в которые попадает месяц: сетка всегда одной высоты. */
export function monthGrid(day: string) {
  const first = `${day.slice(0, 7)}-01`;
  const weekday = (new Date(utc(first)).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => addDays(first, i - weekday));
}
