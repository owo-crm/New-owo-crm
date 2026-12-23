/** Время писем: всегда Europe/Warsaw, как его видит команда. */
const TZ = "Europe/Warsaw";
const parts = (d: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );

export const warsawDay = (d: Date) => {
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}`;
};
const dayNumber = (d: Date) => Date.parse(`${warsawDay(d)}T00:00:00Z`) / 86_400_000;
/** Календарных дней между датами: вчера вечером → сегодня утром = 1. */
export const daysBetween = (from: Date, to: Date) => dayNumber(to) - dayNumber(from);

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pl-PL", { timeZone: TZ, ...o }).format(d);
export const clock = (d: Date) => fmt(d, { hour: "2-digit", minute: "2-digit" });

/** Список: сегодня «10:41», до недели «pt.», дальше «1 gru». */
export function shortTime(iso: string, now: Date) {
  const d = new Date(iso);
  const days = daysBetween(d, now);
  if (days === 0) return clock(d);
  if (days > 0 && days < 7) return fmt(d, { weekday: "short" });
  return fmt(d, { day: "numeric", month: "short", ...(warsawDay(d).slice(0, 4) !== warsawDay(now).slice(0, 4) && { year: "numeric" }) });
}

/** В письме: «10:41» сегодня, иначе «wt. 10:02» или «1 gru, 08:00». */
export function messageTime(iso: string, now: Date) {
  const d = new Date(iso);
  const days = daysBetween(d, now);
  if (days === 0) return clock(d);
  if (days > 0 && days < 7) return `${fmt(d, { weekday: "short" })} ${clock(d)}`;
  return `${fmt(d, { day: "numeric", month: "short" })}, ${clock(d)}`;
}

/** «2026-12-24T08:00» по Варшаве (поле datetime-local) → ISO. Учитывает зимнее и летнее время. */
export function warsawToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const wanted = Date.parse(`${local}:00Z`);
  if (Number.isNaN(wanted)) return null;
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(guess));
    guess += wanted - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  }
  return new Date(guess).toISOString();
}

/** Быстрые варианты «Wyślij później»: завтра 8:00 и ближайший понедельник 8:00 (значения datetime-local). */
export function schedulePresets(now: Date) {
  const day = (n: number) => new Date((dayNumber(now) + n) * 86_400_000).toISOString().slice(0, 10);
  const weekday = new Date(dayNumber(now) * 86_400_000).getUTCDay();
  return { tomorrow: `${day(1)}T08:00`, monday: `${day((8 - weekday) % 7 || 7)}T08:00` };
}
