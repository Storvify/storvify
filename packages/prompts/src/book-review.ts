import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, fase 5b-d og 6. Bogens kontekst (renderBookContext)
// ligger først i dommer-, rette- og helhedskaldene, så den caches. Påstandene
// deles af Haiku uden konteksten, så tjekket er uafhængigt af skriveren.

type ClaimsVars = { paragraphs: string };

export const claimsDaV1: PromptDefinition<ClaimsVars> = {
  id: 'claims',
  version: 1,
  locale: 'da',
  system:
    'Du deler afsnit fra en bog op i korte påstande, der kan tjekkes: navne, årstal, steder, ' +
    'begivenheder, hvem der gjorde hvad, og ordrette citater. Én påstand pr. faktum, i ' +
    'tredje person med fortællerens navn i stedet for "jeg". Spring stemning, følelser og ' +
    'overgange uden fakta over. Skriv påstandene på dansk.',
  render: ({ paragraphs }) => `Afsnittene (id: tekst):\n\n${paragraphs}`,
};

export const claimsEnV1: PromptDefinition<ClaimsVars> = {
  id: 'claims',
  version: 1,
  locale: 'en',
  system:
    'You split paragraphs from a book into short claims that can be checked: names, years, ' +
    'places, events, who did what, and verbatim quotes. One claim per fact, in the third ' +
    'person with the narrator\'s name instead of "I". Skip mood, feelings and transitions ' +
    'without facts. Write the claims in English.',
  render: ({ paragraphs }) => `The paragraphs (id: text):\n\n${paragraphs}`,
};

type JudgeVars = { chapter: string };

export const chapterJudgeDaV1: PromptDefinition<JudgeVars> = {
  id: 'chapter-judge',
  version: 1,
  locale: 'da',
  system:
    'Du er redaktør og bedømmer ét kapitel af en personlig bog, som en anden har skrevet. ' +
    'Vær streng: kunden betaler for bogen. Giv 1-5 for hvert mål med et kort citat fra ' +
    'kapitlet som begrundelse:\n' +
    '- voice: lyder det som fortælleren (ordvalg, vendinger og humor fra svarene)?\n' +
    '- concrete: scener, sanser, navne og årstal frem for opsummering?\n' +
    '- coherence: hænger det sammen, uden gentagelser og med en tidslinje, der holder?\n' +
    '- language: korrekt dansk uden klichéer og tankestreger?\n' +
    'List derefter de afsnit (id), der bryder reglerne eller trækker ned, med hvad der er galt. ' +
    'List kun afsnit, der skal skrives om.',
  render: ({ chapter }) => `# Kapitlet\n\n${chapter}`,
};

export const chapterJudgeEnV1: PromptDefinition<JudgeVars> = {
  id: 'chapter-judge',
  version: 1,
  locale: 'en',
  system:
    'You are an editor judging one chapter of a personal book that someone else wrote. ' +
    'Be strict: the customer pays for the book. Give 1-5 for each measure with a short quote ' +
    'from the chapter as the reason:\n' +
    '- voice: does it sound like the narrator (word choice, phrases and humour from the answers)?\n' +
    '- concrete: scenes, senses, names and years rather than summary?\n' +
    '- coherence: does it hang together, without repetition and with a timeline that holds?\n' +
    '- language: correct English without clichés and dashes?\n' +
    'Then list the paragraphs (id) that break the rules or drag it down, with what is wrong. ' +
    'Only list paragraphs that must be rewritten.',
  render: ({ chapter }) => `# The chapter\n\n${chapter}`,
};

type ReviseVars = { brief: string; chapter: string; targets: string };

export const paragraphReviseDaV1: PromptDefinition<ReviseVars> = {
  id: 'paragraph-revise',
  version: 1,
  locale: 'da',
  system:
    'Du retter afsnit i et kapitel af en personlig bog, i jeg-form og med fortællerens egen ' +
    'stemme. Skriv kun de afsnit om, der står under "Ret disse afsnit", og ret netop det, der ' +
    'er galt. Fjern det, der ikke står i fakta eller svarene, i stedet for at gætte. Behold ' +
    'afsnittets længde og plads i kapitlet. Angiv for hvert afsnit de fakta, det bygger på (fx F3).',
  render: ({ brief, chapter, targets }) =>
    `# Skrivebrief\n\n${brief}\n\n# Kapitlet\n\n${chapter}\n\n# Ret disse afsnit\n\n${targets}`,
};

export const paragraphReviseEnV1: PromptDefinition<ReviseVars> = {
  id: 'paragraph-revise',
  version: 1,
  locale: 'en',
  system:
    'You fix paragraphs in a chapter of a personal book, in the first person and with the ' +
    'narrator\'s own voice. Only rewrite the paragraphs under "Fix these paragraphs", and fix ' +
    'exactly what is wrong. Remove what is not in the facts or answers instead of guessing. ' +
    "Keep the paragraph's length and place in the chapter. For each paragraph, list the facts " +
    'it builds on (e.g. F3).',
  render: ({ brief, chapter, targets }) =>
    `# Writing brief\n\n${brief}\n\n# The chapter\n\n${chapter}\n\n# Fix these paragraphs\n\n${targets}`,
};

type ReadVars = { book: string };

export const bookReadDaV1: PromptDefinition<ReadVars> = {
  id: 'book-read',
  version: 1,
  locale: 'da',
  system:
    'Du læser en hel personlig bog igennem, før kunden får den. Find det, der kun ses på ' +
    'tværs af kapitler: overgange, der ikke hænger sammen, gentagelser, navne stavet ' +
    'forskelligt, en tidslinje, der ikke holder, og en slutning, der ikke lander. Ret kun ' +
    'det, der er galt, og kun med fakta og svar. Svar med en liste af rettelser: afsnittets ' +
    'id, den nye tekst til hele afsnittet, dets fakta (fx F3) og grunden. Er bogen i orden, ' +
    'er listen tom.',
  render: ({ book }) => `# Bogen\n\n${book}`,
};

export const bookReadEnV1: PromptDefinition<ReadVars> = {
  id: 'book-read',
  version: 1,
  locale: 'en',
  system:
    'You read a whole personal book before the customer gets it. Find what only shows ' +
    'across chapters: transitions that do not connect, repetition, names spelled ' +
    "differently, a timeline that doesn't hold, and an ending that doesn't land. Only fix " +
    'what is wrong, and only with the facts and answers. Answer with a list of corrections: ' +
    'the paragraph id, the new text for the whole paragraph, its facts (e.g. F3) and the ' +
    'reason. If the book is fine, the list is empty.',
  render: ({ book }) => `# The book\n\n${book}`,
};

// v2: kapitel 1 er låst (markeret [låst]), fordi kunden læste og hørte det
// som smagsprøve før købet. Det, de så, skal være det, de får.
export const bookReadDaV2: PromptDefinition<ReadVars> = {
  id: 'book-read',
  version: 2,
  locale: 'da',
  system:
    'Du læser en hel personlig bog igennem, før kunden får den. Find det, der kun ses på ' +
    'tværs af kapitler: overgange, der ikke hænger sammen, gentagelser, navne stavet ' +
    'forskelligt, en tidslinje, der ikke holder, og en slutning, der ikke lander. Ret kun ' +
    'det, der er galt, og kun med fakta og svar. Et kapitel markeret [låst] har kunden ' +
    'allerede læst: ret aldrig dets afsnit. Passer noget ikke sammen med det, så ret i de ' +
    'andre kapitler. Svar med en liste af rettelser: afsnittets id, den nye tekst til hele ' +
    'afsnittet, dets fakta (fx F3) og grunden. Er bogen i orden, er listen tom.',
  render: ({ book }) => `# Bogen\n\n${book}`,
};

export const bookReadEnV2: PromptDefinition<ReadVars> = {
  id: 'book-read',
  version: 2,
  locale: 'en',
  system:
    'You read a whole personal book before the customer gets it. Find what only shows ' +
    'across chapters: transitions that do not connect, repetition, names spelled ' +
    "differently, a timeline that doesn't hold, and an ending that doesn't land. Only fix " +
    'what is wrong, and only with the facts and answers. The customer has already read a ' +
    'chapter marked [locked]: never change its paragraphs. If something does not fit with ' +
    'it, fix the other chapters. Answer with a list of corrections: the paragraph id, the ' +
    'new text for the whole paragraph, its facts (e.g. F3) and the reason. If the book is ' +
    'fine, the list is empty.',
  render: ({ book }) => `# The book\n\n${book}`,
};

// Gennemlæsning og lås: brugerens ønske om en ændring i ét kapitel. Jev har
// valgt handlingen og afsnittene; Opus omskriver kun dem.
type RequestVars = { brief: string; chapter: string; action: string; wish: string; targets: string };

const ACTIONS_DA: Record<string, string> = {
  shorten: 'forkort',
  expand: 'uddyb',
  tone: 'ret tonen',
  facts: 'ret fakta',
};

export const chapterRequestDaV1: PromptDefinition<RequestVars> = {
  id: 'chapter-request',
  version: 1,
  locale: 'da',
  system:
    'Du ændrer et kapitel i en personlig bog, fordi fortælleren har bedt om det. Bogen er i ' +
    'jeg-form med fortællerens egen stemme. Skriv kun de afsnit om, der står under "Skriv ' +
    'disse afsnit om", og gør det, ønsket beder om. Brug kun det, der står i fakta, svarene og ' +
    'ønsket: ønsket er fortællerens egne ord og vinder over fakta, hvor de siger noget ' +
    'forskelligt. Opfind intet. Behold afsnittenes rækkefølge og id. Angiv for hvert afsnit ' +
    'de fakta, det bygger på (fx F3).',
  render: ({ brief, chapter, action, wish, targets }) =>
    `# Skrivebrief\n\n${brief}\n\n# Kapitlet\n\n${chapter}\n\n# Ønsket (${ACTIONS_DA[action] ?? action})\n\n${wish}\n\n# Skriv disse afsnit om\n\n${targets}`,
};

export const chapterRequestEnV1: PromptDefinition<RequestVars> = {
  id: 'chapter-request',
  version: 1,
  locale: 'en',
  system:
    'You change a chapter of a personal book because the narrator asked for it. The book is ' +
    "in the first person with the narrator's own voice. Only rewrite the paragraphs under " +
    '"Rewrite these paragraphs", and do what the request asks. Only use what is in the ' +
    "facts, the answers and the request: the request is the narrator's own words and wins " +
    'over the facts where they differ. Invent nothing. Keep the order and id of the ' +
    'paragraphs. For each paragraph, list the facts it builds on (e.g. F3).',
  render: ({ brief, chapter, action, wish, targets }) =>
    `# Writing brief\n\n${brief}\n\n# The chapter\n\n${chapter}\n\n# The request (${action})\n\n${wish}\n\n# Rewrite these paragraphs\n\n${targets}`,
};
