import { giftTimeNow, giftToday } from '@storvify/shared';

/** En dato (YYYY-MM-DD) skrevet ud på brugerens sprog: 24. december 2026. */
export function formatDay(day: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

/** Den danske dag, et tidspunkt (ISO) faldt på, skrevet ud. */
export function formatMoment(iso: string, locale: string): string {
  return formatDay(giftToday(new Date(iso)), locale);
}

/** Et klokkeslæt ("HH:MM") skrevet på brugerens sprog: 8.00 på dansk, 8:00 på engelsk. */
export function formatTime(time: string, locale: string): string {
  const [hour, minute] = time.split(':').map(Number) as [number, number];
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, 0, 1, hour, minute)),
  );
}

/** Det danske klokkeslæt, et tidspunkt (ISO) faldt på, skrevet ud: 14.32. */
export function formatMomentTime(iso: string, locale: string): string {
  return formatTime(giftTimeNow(new Date(iso)), locale);
}
