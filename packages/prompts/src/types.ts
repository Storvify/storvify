import type { BookTemplateId, Locale } from '@storvify/shared';

/**
 * En versioneret prompt. Ændringer i teksten skal altid give en ny version,
 * så vi kan spore hvilken prompt en given bog er skrevet med.
 */
export interface PromptDefinition<Vars extends Record<string, string> = Record<string, string>> {
  id: string;
  version: number;
  locale: Locale;
  system: string;
  render: (vars: Vars) => string;
}

export interface BookTemplate {
  id: BookTemplateId;
  version: number;
  name: Record<Locale, string>;
  chapters: { key: string; title: Record<Locale, string> }[];
}
