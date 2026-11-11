import { giftToday } from '@storvify/shared';

/** En dato (YYYY-MM-DD) skrevet ud på brugerens sprog: 24. december 2026. */
export function formatDay(day: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

/** Den danske dag, et tidspunkt (ISO) faldt på, skrevet ud. */
export function formatMoment(iso: string, locale: string): string {
  return formatDay(giftToday(new Date(iso)), locale);
}
