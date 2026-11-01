import da from './da.json';
import en from './en.json';

export type Locale = 'da' | 'en';
type Key = keyof typeof da;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
const messages: Record<Locale, Record<Key, string>> = { da, en };

// Sproget kommer senere fra brugerens profil (profiles.locale). Indtil da er appen på dansk.
export const locale: Locale = 'da';

export function t(key: Key, vars?: Record<string, string | number>) {
  return messages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? ''));
}
