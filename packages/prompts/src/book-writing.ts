import type { Locale } from '@storvify/shared';
import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, fase 4. Bogens kontekst (regler, fakta [F1 …] og
// svarene [S1 …]) er den samme for skrivebriefen og alle kapitler og ligger
// først, så den caches. Briefen kommer bagefter, og til sidst kapitlet.

/** Bogens kontekst, som alle kald starter med. Ændres kun, når bogen gør. */
export function renderBookContext(
  locale: Locale,
  vars: { narrator: string; rules: string; facts: string; answers: string },
): string {
  return locale === 'da'
    ? `Fortælleren hedder ${vars.narrator}.\n\n# Regler og ramme\n\n${vars.rules}\n\n` +
        `# Fakta (godkendt af fortælleren)\n\n${vars.facts}\n\n# Fortællerens svar\n\n${vars.answers}`
    : `The narrator's name is ${vars.narrator}.\n\n# Rules and frame\n\n${vars.rules}\n\n` +
        `# Facts (approved by the narrator)\n\n${vars.facts}\n\n# The narrator's answers\n\n${vars.answers}`;
}

type BriefVars = { outline: string; targetWords: string };

export const bookBriefDaV1: PromptDefinition<BriefVars> = {
  id: 'book-brief',
  version: 1,
  locale: 'da',
  system:
    'Du forbereder en personlig bog om et menneskes liv, skrevet i jeg-form. Lav en kort ' +
    'skrivebrief, som forfatteren af hvert kapitel følger:\n' +
    '- voice: hvordan fortælleren lyder (ordvalg, sætningslængde, humor, dialekt), med belæg i svarene.\n' +
    '- phrases: op til 15 typiske ord og vendinger, kopieret ordret fra svarene.\n' +
    '- tone: bogens tone i én sætning.\n' +
    '- chapters: for hvert kapitel i dispositionen dets rolle i bogens bue og dets ordtal. ' +
    'Ordtallene skal tilsammen give bogens ordtal.\n' +
    'Byg kun på regler, fakta og svar. Skriv på dansk.',
  render: ({ outline, targetWords }) =>
    `Bogen skal være ${targetWords} ord.\n\nDen valgte disposition:\n${outline}`,
};

export const bookBriefEnV1: PromptDefinition<BriefVars> = {
  id: 'book-brief',
  version: 1,
  locale: 'en',
  system:
    "You are preparing a personal book about a person's life, written in the first person. " +
    'Make a short writing brief that the author of each chapter follows:\n' +
    '- voice: how the narrator sounds (word choice, sentence length, humour, dialect), backed by the answers.\n' +
    '- phrases: up to 15 typical words and phrases, copied verbatim from the answers.\n' +
    "- tone: the book's tone in one sentence.\n" +
    "- chapters: for each chapter in the outline its role in the book's arc and its word count. " +
    "The word counts must add up to the book's word count.\n" +
    'Build only on the rules, facts and answers. Write in English.',
  render: ({ outline, targetWords }) =>
    `The book must be ${targetWords} words.\n\nThe chosen outline:\n${outline}`,
};

type ChapterVars = {
  brief: string;
  previous: string;
  title: string;
  summary: string;
  role: string;
  facts: string;
  words: string;
};

export const chapterWriterDaV2: PromptDefinition<ChapterVars> = {
  id: 'chapter-writer',
  version: 2,
  locale: 'da',
  system:
    'Du skriver ét kapitel af en personlig bog om et menneskes liv, i jeg-form og med ' +
    'fortællerens egen stemme. Følg reglerne og rammen nøje. Del kapitlet i afsnit, og angiv ' +
    'for hvert afsnit de fakta, det bygger på (fx F3). Et afsnit uden fakta er en overgang.',
  render: ({ brief, previous, title, summary, role, facts, words }) =>
    `# Skrivebrief\n\n${brief}\n\n` +
    (previous ? `# Kapitlerne indtil nu\n\n${previous}\n\n` : '') +
    `# Skriv dette kapitel\n\nTitel: ${title}\nIndhold: ${summary}\nRolle i bogen: ${role}\n` +
    `Ordtal: ${words}\nKapitlets fakta: ${facts}\n\n` +
    'Brug kapitlets fakta og de svar, de kom fra. Hver begivenhed og hvert citat skal med.',
};

export const chapterWriterEnV2: PromptDefinition<ChapterVars> = {
  id: 'chapter-writer',
  version: 2,
  locale: 'en',
  system:
    "You write one chapter of a personal book about a person's life, in the first person and " +
    "in the narrator's own voice. Follow the rules and the frame closely. Split the chapter " +
    'into paragraphs, and for each paragraph give the facts it builds on (e.g. F3). A ' +
    'paragraph without facts is a transition.',
  render: ({ brief, previous, title, summary, role, facts, words }) =>
    `# Writing brief\n\n${brief}\n\n` +
    (previous ? `# The chapters so far\n\n${previous}\n\n` : '') +
    `# Write this chapter\n\nTitle: ${title}\nContent: ${summary}\nRole in the book: ${role}\n` +
    `Word count: ${words}\nThe chapter's facts: ${facts}\n\n` +
    "Use the chapter's facts and the answers they came from. Every event and every quote must be included.",
};
