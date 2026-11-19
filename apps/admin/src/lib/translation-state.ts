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
  missing: 'border border-dashed border-base-content',
  machine: 'bg-base-300',
  stale: 'bg-secondary font-medium text-secondary-content',
  reviewed: 'bg-primary text-primary-content',
};
