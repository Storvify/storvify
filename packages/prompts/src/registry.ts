import type { LifeStage, Locale } from '@storvify/shared';
import { chapterWriterDaV1, chapterWriterEnV1 } from './chapter-writer';
import {
  followUpQuestionsDaV1,
  followUpQuestionsDaV2,
  followUpQuestionsDaV3,
  followUpQuestionsDaV4,
  followUpQuestionsEnV1,
  followUpQuestionsEnV2,
  followUpQuestionsEnV3,
  followUpQuestionsEnV4,
} from './follow-ups';
import {
  bookReadDaV1,
  bookReadEnV1,
  bookReadDaV2,
  bookReadEnV2,
  chapterJudgeDaV1,
  chapterJudgeEnV1,
  chapterRequestDaV1,
  chapterRequestEnV1,
  claimsDaV1,
  claimsEnV1,
  paragraphReviseDaV1,
  paragraphReviseEnV1,
} from './book-review';
import { bookBriefDaV1, bookBriefEnV1, chapterWriterDaV2, chapterWriterEnV2 } from './book-writing';
import {
  gapQuestionsDaV1,
  gapQuestionsEnV1,
  memoryOverviewDaV1,
  memoryOverviewEnV1,
} from './memory-gaps';
import { outlineDaV1, outlineDaV2, outlineEnV1, outlineEnV2 } from './outline';
import {
  storyBibleDaV1,
  storyBibleDaV2,
  storyBibleDaV3,
  storyBibleDaV4,
  storyBibleEnV1,
  storyBibleEnV2,
  storyBibleEnV3,
  storyBibleEnV4,
} from './story-bible';
import { freeV1 } from './templates/free';
import { legacyV1 } from './templates/legacy';
import { lifeStoryV1, lifeStoryV2 } from './templates/life-story';
import { oneChapterV1, oneChapterV2 } from './templates/one-chapter';
import type { BookTemplate, PromptDefinition, TemplateTopic } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prompts: PromptDefinition<any>[] = [
  chapterWriterDaV1,
  chapterWriterEnV1,
  storyBibleDaV1,
  storyBibleEnV1,
  storyBibleDaV2,
  storyBibleEnV2,
  storyBibleDaV3,
  storyBibleEnV3,
  storyBibleDaV4,
  storyBibleEnV4,
  outlineDaV1,
  outlineEnV1,
  outlineDaV2,
  outlineEnV2,
  bookBriefDaV1,
  bookBriefEnV1,
  chapterWriterDaV2,
  chapterWriterEnV2,
  claimsDaV1,
  claimsEnV1,
  chapterJudgeDaV1,
  chapterJudgeEnV1,
  paragraphReviseDaV1,
  paragraphReviseEnV1,
  bookReadDaV1,
  bookReadEnV1,
  bookReadDaV2,
  bookReadEnV2,
  chapterRequestDaV1,
  chapterRequestEnV1,
  memoryOverviewDaV1,
  memoryOverviewEnV1,
  gapQuestionsDaV1,
  gapQuestionsEnV1,
  followUpQuestionsDaV1,
  followUpQuestionsEnV1,
  followUpQuestionsDaV2,
  followUpQuestionsEnV2,
  followUpQuestionsDaV3,
  followUpQuestionsEnV3,
  followUpQuestionsDaV4,
  followUpQuestionsEnV4,
];
const templates: BookTemplate[] = [
  oneChapterV1,
  oneChapterV2,
  lifeStoryV1,
  lifeStoryV2,
  legacyV1,
  freeV1,
];

/** Henter den nyeste version af en prompt, medmindre en bestemt version angives. */
export function getPrompt(id: string, locale: Locale, version?: number) {
  const matches = prompts
    .filter((p) => p.id === id && p.locale === locale && (version == null || p.version === version))
    .sort((a, b) => b.version - a.version);
  const prompt = matches[0];
  if (!prompt) throw new Error(`Prompt not found: ${id}@${version ?? 'latest'} (${locale})`);
  return prompt;
}

/**
 * Skabelonen i præcis den version, bogen blev startet med (books.template_version).
 * Versionen er påkrævet, så en bog ikke skifter emner, fordi en nyere version
 * kommer til (docs/BOOK_FLOWS.md).
 */
export function getTemplate(id: string, version: number) {
  const template = templates.find((t) => t.id === id && t.version === version);
  if (!template) throw new Error(`Template not found: ${id}@${version}`);
  return template;
}

/** Nyeste version af en skabelon. Kun til nye bøger. */
export function getLatestTemplate(id: string) {
  const template = templates.filter((t) => t.id === id).sort((a, b) => b.version - a.version)[0];
  if (!template) throw new Error(`Template not found: ${id}@latest`);
  return template;
}

/**
 * Bogens emner i bogens rækkefølge. Kan emnerne vælges (`choice`), er det de
 * valgte fra opsætningen i brugerens rækkefølge, eller de foreslåede, før der
 * er valgt. Ellers er det skabelonens faste emner.
 */
export function bookTopics(template: BookTemplate, chosen?: readonly string[]): TemplateTopic[] {
  if (!template.choice) return template.chapters;
  const { suggested } = template.choice;
  if (!chosen) return template.chapters.filter((topic) => suggested.includes(topic.key));
  return chosen.flatMap((key) => template.chapters.find((topic) => topic.key === key) ?? []);
}

/** Et emne eller en formulering passer til livsfasen. Uden `stages`: alle. */
export function fitsStage(item: { stages?: LifeStage[] }, stage: LifeStage): boolean {
  return !item.stages || item.stages.includes(stage);
}

/** De emner, "Hjælp mig på vej" vælger: skabelonens forslag, der passer til livsfasen. */
export function suggestedTopics(template: BookTemplate, stage: LifeStage): string[] {
  const suggested = template.choice?.suggested ?? [];
  return template.chapters
    .filter((topic) => suggested.includes(topic.key) && fitsStage(topic, stage))
    .map((topic) => topic.key);
}

export function listTemplates() {
  return templates;
}
