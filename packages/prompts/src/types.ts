import type { BookTemplateId, LifeStage, Locale, TopicGroup } from '@storvify/shared';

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
 * Promptens id og version, som de gemmes i `prompt_version` (fx
 * "chapter-writer@2"), så vi kan se, hvilken prompt et resultat kom fra.
 */
export function promptTag(prompt: Pick<PromptDefinition, 'id' | 'version'>): string {
  return `${prompt.id}@${prompt.version}`;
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
  // Kun i den hjælpende måde (topics-broad.ts): trinnets korte navn
  // ("Dine allerførste år"), der står over spørgsmålet.
  subtopic?: Record<Locale, string>;
  // Kun på hovedspørgsmålet: ledetrådene til netop denne formulering. De
  // erstatter emnets `prompts`, så hjælpen passer til det, der bliver spurgt om.
  prompts?: Record<Locale, string>[];
}

/**
 * En ledetråd er enten én tekst til alle eller en liste af formuleringer.
 * Hver livsfase skal have mindst én formulering, der passer. Passer flere,
 * vælger api'en mellem dem (docs/BOOK_PIPELINE.md).
 */
export type TemplatePrompt = Record<Locale, string> | PromptOption[];

/**
 * Et emne i interviewet. `questions` er emnets hovedspørgsmål i den rækkefølge,
 * de stilles; i kataloget er der tre (TOPIC_QUESTIONS). Uden dem viser
 * interviewet "Fortæl om <titel>" (version 1). `prompts` er 2-3 ledetråde, der
 * hjælper, hvis man går i stå. Har formuleringen af et hovedspørgsmål sine egne
 * ledetråde, bruges de i stedet. `stages` er de livsfaser, emnet passer til;
 * udeladt: alle. `followUpMinutes` er de minutter, der skal være fortalt under
 * emnet, før der kommer opfølgende spørgsmål: man fortæller frit først
 * (brugerens egen periode og de åbne emner). Udeladt: ingen grænse.
 */
export interface TemplateTopic {
  key: string;
  title: Record<Locale, string>;
  questions?: TemplatePrompt[];
  prompts: TemplatePrompt[];
  stages?: LifeStage[];
  followUpMinutes?: number;
  // Hovedspørgsmålenes ledetråde er korte: stikord i de åbne emner og korte
  // hjælpespørgsmål i de brede. Appen viser dem som mærkater under "Til
  // inspiration" i stedet for listen "Hvis du går i stå".
  ideas?: boolean;
  // Kun i emnekataloget: den del af livet, appen viser emnet under.
  group?: TopicGroup;
}

/**
 * Hvordan brugeren vælger emner i opsætningen. `suggested` er de emner, "Hjælp
 * mig på vej" vælger, i katalogets rækkefølge. `min` og `max` gælder, når man
 * selv vælger eller retter.
 */
export interface TopicChoice {
  suggested: string[];
  min: number;
  max: number;
}

/**
 * Bogen handler om én periode af livet. `periods` er de perioder, man kan
 * vælge imellem, og `own` er emnet for en periode, brugeren selv finder på og
 * giver et navn (OWN_PERIOD). Efter perioden kommer de faste kapitler
 * (`fixed`), som handler om den. Alle nøgler står i skabelonens `chapters`.
 * `titles` giver de faste kapitler en titel, der passer til den valgte periode
 * (fx "Hverdagen som barn"), pr. periode og kapitel. En periode eller et
 * kapitel uden titel her, og brugerens egen periode, beholder kapitlets egen.
 */
export interface PeriodChoice {
  periods: string[];
  own: string;
  fixed: string[];
  titles?: Record<string, Record<string, Record<Locale, string>>>;
}

export interface BookTemplate {
  id: BookTemplateId;
  version: number;
  name: Record<Locale, string>;
  // Med `choice` er `chapters` kataloget, bogens emner vælges fra, og bogen
  // har sine egne emner (bookTopics). Med `period` vælges én periode, og
  // bogens emner er den og de faste kapitler. Uden begge er `chapters`
  // bogens faste emner.
  chapters: TemplateTopic[];
  // De samme emner med ét åbent spørgsmål hver, når bogen kan skifte mellem
  // de to måder at fortælle på (TopicShape i @storvify/shared). `chapters`
  // er da de brede. Samme nøgler i begge.
  open?: TemplateTopic[];
  choice?: TopicChoice;
  period?: PeriodChoice;
}
