import type { Answer } from '@storvify/shared';
import type { Locale, useI18n } from '../i18n/i18n';

type T = ReturnType<typeof useI18n>['t'];

/** Hvordan et svar blev til: "Indtalt · 4 min · 12. nov." eller "Skrevet · 14. nov.". */
export function answerSource(answer: Answer, t: T, locale: Locale): string {
  return answerSourceParts(answer, t, locale).join(' · ');
}

/** De samme dele hver for sig, til steder der sætter dem med mellemrum i stedet for prikker. */
export function answerSourceParts(answer: Answer, t: T, locale: Locale): string[] {
  const date = answerWhen(answer.createdAt, t, locale);
  if (answer.kind === 'text') return [t('answers.text'), date];
  const minutes =
    answer.durationMs === null
      ? null
      : t('answers.minutes', { count: Math.max(1, Math.round(answer.durationMs / 60_000)) });
  return [t('answers.sourceVoice'), minutes, date].filter((part): part is string => Boolean(part));
}

/**
 * Tidspunktet så nært som muligt: "i dag kl. 13.29" og "i går kl. 9.05",
 * ellers datoen, og året kun når det ikke er i år.
 */
export function answerWhen(iso: string, t: T, locale: Locale): string {
  const at = new Date(iso);
  const today = new Date();
  const days = Math.round(
    (new Date(today.toDateString()).getTime() - new Date(at.toDateString()).getTime()) / 86_400_000,
  );
  if (days === 0 || days === 1) {
    const day = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day');
    const time = at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
    return t('answers.atTime', { day, time });
  }
  return at.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: at.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}
