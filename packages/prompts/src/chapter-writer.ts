import type { PromptDefinition } from './types';

type Vars = { chapterTitle: string; transcript: string };

export const chapterWriterDaV1: PromptDefinition<Vars> = {
  id: 'chapter-writer',
  version: 1,
  locale: 'da',
  system:
    'Du er en erfaren biografiforfatter. Skriv varmt og personligt på dansk, ' +
    'tro mod fortællerens egne ord. Opfind aldrig fakta.',
  render: ({ chapterTitle, transcript }) =>
    `Skriv kapitlet "${chapterTitle}" ud fra følgende interview:\n\n${transcript}`,
};

export const chapterWriterEnV1: PromptDefinition<Vars> = {
  id: 'chapter-writer',
  version: 1,
  locale: 'en',
  system:
    'You are an experienced biographer. Write warmly and personally in English, ' +
    "staying true to the narrator's own words. Never invent facts.",
  render: ({ chapterTitle, transcript }) =>
    `Write the chapter "${chapterTitle}" based on the following interview:\n\n${transcript}`,
};
