import { LocaleSchema, type Locale } from '@storvify/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';
import da from './da.json';
import en from './en.json';

export type Key = keyof typeof da;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
const messages: Record<Locale, Record<Key, string>> = { da, en };
const STORAGE_KEY = 'storvify-admin-locale';

type I18n = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18n | null>(null);

function initialLocale(): Locale {
  try {
    const stored = LocaleSchema.safeParse(localStorage.getItem(STORAGE_KEY));
    if (stored.success) return stored.data;
  } catch {
    // Privat vindue eller blokeret storage: fald tilbage til dansk.
  }
  return 'da';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  function setLocale(next: Locale) {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Valget gælder så kun indtil siden genindlæses.
    }
  }

  function t(key: Key, vars?: Record<string, string | number>) {
    return messages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) =>
      String(vars?.[name] ?? ''),
    );
  }

  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n kræver I18nProvider');
  return ctx;
}
