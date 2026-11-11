import type { Locale } from '@storvify/shared';
import { chapterWriterDaV1, chapterWriterEnV1 } from './chapter-writer';
import {
  bookReadDaV1,
  bookReadEnV1,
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
import { outlineDaV1, outlineEnV1 } from './outline';
import { storyBibleDaV1, storyBibleDaV2, storyBibleEnV1, storyBibleEnV2 } from './story-bible';
import { freeV1 } from './templates/free';
import { legacyV1 } from './templates/legacy';
import { lifeStoryV1 } from './templates/life-story';
import { oneChapterV1 } from './templates/one-chapter';
import type { BookTemplate, PromptDefinition } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prompts: PromptDefinition<any>[] = [
  chapterWriterDaV1,
  chapterWriterEnV1,
  storyBibleDaV1,
  storyBibleEnV1,
  storyBibleDaV2,
  storyBibleEnV2,
  outlineDaV1,
  outlineEnV1,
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
  chapterRequestDaV1,
  chapterRequestEnV1,
];
const templates: BookTemplate[] = [oneChapterV1, lifeStoryV1, legacyV1, freeV1];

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

export function listTemplates() {
  return templates;
}
