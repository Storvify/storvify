import { createContext, useContext, useState, type ReactNode } from 'react';
import da from './da.json';
import en from './en.json';

export type Locale = 'da' | 'en';
type Key = keyof typeof da;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
const messages: Record<Locale, Record<Key, string>> = { da, en };

type I18n = {
  locale: Locale;
  t: (key: Key, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18n | null>(null);

// Før login kender vi ikke profiles.locale, så browserens sprog afgør det.
function initialLocale(): Locale {
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'da';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale] = useState<Locale>(initialLocale);

  function t(key: Key, vars?: Record<string, string | number>) {
    return messages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) =>
      String(vars?.[name] ?? ''),
    );
  }

  return <I18nContext.Provider value={{ locale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n kræver I18nProvider');
  return ctx;
}
