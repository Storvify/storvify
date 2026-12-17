/** Vores tidszone. Gaver, opslag og rapporter regnes i dansk tid. */
export const TIME_ZONE = 'Europe/Copenhagen';

/** Datoen i Danmark (YYYY-MM-DD). */
export function danishDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

/** Timen i Danmark (0-23). */
export function danishHour(date: Date): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(date));
}

/** "for 5 minutter siden", "for 2 timer siden", "i går". */
export function since(iso: string, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (minutes > -60) return format.format(Math.min(minutes, 0), 'minute');
  if (minutes > -24 * 60) return format.format(Math.round(minutes / 60), 'hour');
  return format.format(Math.round(minutes / (24 * 60)), 'day');
}
