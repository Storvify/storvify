import type { Locale } from '@storvify/shared';
import { chapterWriterDaV1, chapterWriterEnV1 } from './chapter-writer';
import { childhoodV1 } from './templates/childhood';
import { legacyV1 } from './templates/legacy';
import { lifeStoryV1 } from './templates/life-story';
import { loveStoryV1 } from './templates/love-story';
import { workingLifeV1 } from './templates/working-life';
import type { BookTemplate, PromptDefinition } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prompts: PromptDefinition<any>[] = [chapterWriterDaV1, chapterWriterEnV1];
const templates: BookTemplate[] = [lifeStoryV1, childhoodV1, loveStoryV1, workingLifeV1, legacyV1];

/** Henter den nyeste version af en prompt, medmindre en bestemt version angives. */
export function getPrompt(id: string, locale: Locale, version?: number) {
  const matches = prompts
    .filter((p) => p.id === id && p.locale === locale && (version == null || p.version === version))
    .sort((a, b) => b.version - a.version);
  const prompt = matches[0];
  if (!prompt) throw new Error(`Prompt not found: ${id}@${version ?? 'latest'} (${locale})`);
  return prompt;
}

export function getTemplate(id: string, version?: number) {
  const matches = templates
    .filter((t) => t.id === id && (version == null || t.version === version))
    .sort((a, b) => b.version - a.version);
  const template = matches[0];
  if (!template) throw new Error(`Template not found: ${id}@${version ?? 'latest'}`);
  return template;
}

export function listTemplates() {
  return templates;
}
