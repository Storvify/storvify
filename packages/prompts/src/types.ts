import type { BookTemplateId, LifeStage, Locale } from '@storvify/shared';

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

/**
 * Én formulering af en ledetråd. `stages` er de livsfaser, den passer til;
 * uden `stages` passer den til alle. `key` er det, en bogs valg gemmes under
 * (`book_prompt_choices`), så den ændres ikke, når teksten rettes.
 */
export interface PromptOption {
  key: string;
  stages?: LifeStage[];
  text: Record<Locale, string>;
}

/**
 * En ledetråd er enten én tekst til alle eller en liste af formuleringer.
 * Hver livsfase skal have mindst én formulering, der passer. Passer flere,
 * vælger api'en mellem dem (docs/BOOK_PIPELINE.md).
 */
export type TemplatePrompt = Record<Locale, string> | PromptOption[];

export interface BookTemplate {
  id: BookTemplateId;
  version: number;
  name: Record<Locale, string>;
  // `prompts` er 2-3 ledende spørgsmål pr. emne, som interviewet viser som en
  // tjekliste under "Fortæl om …", så man ikke går i stå (docs/STORY_FLOW.md).
  chapters: { key: string; title: Record<Locale, string>; prompts: TemplatePrompt[] }[];
}
