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
