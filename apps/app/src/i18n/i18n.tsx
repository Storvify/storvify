import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import da from './da.json';
import en from './en.json';

export type Locale = 'da' | 'en';
type Key = keyof typeof da;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
const messages: Record<Locale, Record<Key, string>> = { da, en };

type I18n = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18n | null>(null);

const STORAGE_KEY = 'storvify.locale';

// Før login kender vi ikke profiles.locale. Et valg i sprogskiftet vinder,
// ellers afgør browserens sprog det. Lageret kan være spærret (privat vindue).
function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'da' || saved === 'en') return saved;
  } catch {
    // Intet gemt valg; browserens sprog bruges.
  }
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'da';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setLocale(next: Locale) {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Valget gælder så kun, til siden lukkes.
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
