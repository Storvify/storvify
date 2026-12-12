import da from './i18n/app.da.json';
import en from './i18n/app.en.json';
import type { Locale } from './locale';

// Teksterne i app og mobil. Ligger her, så de kun findes ét sted (#34).

export type AppTextKey = keyof typeof da;
export type TextVars = Record<string, string | number>;
export type Translate = (key: AppTextKey, vars?: TextVars) => string;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
export const appMessages: Record<Locale, Record<AppTextKey, string>> = { da, en };

/** Teksten på sproget med {navn} erstattet. En variabel, der ikke er sendt med, bliver tom. */
export function translate(locale: Locale, key: AppTextKey, vars?: TextVars): string {
  return appMessages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) =>
    String(vars?.[name] ?? ''),
  );
}
