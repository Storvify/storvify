import { translationLocales, type Locale, type Translation } from '@storvify/shared';

export type TranslationState = 'missing' | 'machine' | 'stale' | 'reviewed';

type Translatable = { locale: Locale; translations: Translation[] };

/** Hvor langt en tekst er på et sprog, set fra den, der skal rette den. */
export function translationState(item: Translatable, locale: Locale): TranslationState {
  const translation = item.translations.find((t) => t.locale === locale);
  if (!translation) return 'missing';
  if (translation.stale) return 'stale';
  return translation.status;
}

/** Om "Oversæt manglende" vil røre teksten: mangler, eller maskinoversat og forældet. */
export function needsTranslation(item: Translatable): boolean {
  return translationLocales(item.locale).some((locale) => {
    const translation = item.translations.find((t) => t.locale === locale);
    return !translation || (translation.status === 'machine' && translation.stale);
  });
}

export const stateClass: Record<TranslationState, string> = {
  missing: 'text-red-700 ring-1 ring-red-200 dark:text-red-300 dark:ring-red-500/40',
  machine: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  stale: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100',
  reviewed: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100',
};
