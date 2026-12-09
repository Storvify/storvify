import { LocaleSchema, type Locale } from '@storvify/shared';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import da from './da.json';
import en from './en.json';

export type Key = keyof typeof da;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
const messages: Record<Locale, Record<Key, string>> = { da, en };

type I18n = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
};

/** Oversætteren fra useI18n, når den sendes videre til en funktion. */
export type Translate = I18n['t'];

const I18nContext = createContext<I18n | null>(null);

const STORAGE_KEY = 'storvify.locale';

// Før login kender vi ikke profiles.locale. Kommer brugeren fra landingen,
// sender den sproget med som ?lang=, og det gemmes som et valg. Ellers vinder
// et tidligere valg i sprogskiftet, og til sidst browserens sprog. Lageret kan
// være spærret (privat vindue).
function initialLocale(): Locale {
  const fromLanding = LocaleSchema.safeParse(new URLSearchParams(window.location.search).get('lang'));
  if (fromLanding.success) {
    try {
      localStorage.setItem(STORAGE_KEY, fromLanding.data);
    } catch {
      // Valget gælder så kun, til siden lukkes.
    }
    return fromLanding.data;
  }
  try {
    const saved = LocaleSchema.safeParse(localStorage.getItem(STORAGE_KEY));
    if (saved.success) return saved.data;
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
