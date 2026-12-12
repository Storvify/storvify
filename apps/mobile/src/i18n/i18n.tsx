import { translate, type AppTextKey, type Locale, type TextVars, type Translate } from '@storvify/shared';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useState, type ReactNode } from 'react';

type I18n = { locale: Locale; setLocale: (locale: Locale) => void; t: Translate };

const I18nContext = createContext<I18n | null>(null);

// Før login kender vi ikke profiles.locale, så telefonens sprog bruges.
// Efter login sætter (app)/_layout sproget fra profilen; ved log ud nulstiller root-layoutet det.
export function deviceLocale(): Locale {
  return getLocales()[0]?.languageCode === 'en' ? 'en' : 'da';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(deviceLocale);
  const t = (key: AppTextKey, vars?: TextVars) => translate(locale, key, vars);
  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n kræver I18nProvider');
  return ctx;
}
