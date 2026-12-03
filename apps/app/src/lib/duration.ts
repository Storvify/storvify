import type { useI18n } from '../i18n/i18n';

type T = ReturnType<typeof useI18n>['t'];

/** En tid i lyden som m:ss. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** En lydbogs længde som "3 t 40 min" eller "40 min". */
export function formatDuration(seconds: number, t: T): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0
    ? t('duration.hoursMinutes', { hours, minutes: minutes % 60 })
    : t('duration.minutes', { minutes });
}

/** En tid i lyden, som en skærmlæser læser den op: "2 minutter, 10 sekunder". */
export function spokenClock(seconds: number, t: T): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  const min = minutes === 1 ? t('duration.minuteOne') : t('duration.minuteMany', { count: minutes });
  const sec = rest === 1 ? t('duration.secondOne') : t('duration.secondMany', { count: rest });
  if (minutes === 0) return sec;
  return rest === 0 ? min : `${min}, ${sec}`;
}
