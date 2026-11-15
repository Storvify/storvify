import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, fase 1b: luk hullerne i Fortæl frit. Minderne står
// som [S1], [S2] … i transcript. Først en oversigt over det, der er nævnt
// (Opus), så spørgsmål til de punkter, Jev ikke finder en episode om (Haiku).
type OverviewVars = { narrator: string; transcript: string };

export const memoryOverviewDaV1: PromptDefinition<OverviewVars> = {
  id: 'memory-overview',
  version: 1,
  locale: 'da',
  system:
    'Du hjælper med at skrive en personlig bog om et menneskes liv. Du får fortællerens ' +
    'minder, transskriberet fra tale og fortalt i den rækkefølge, de faldt fortælleren ind. ' +
    'Lav en kort oversigt over det, bogen kommer til at handle om: de perioder af livet, de ' +
    'personer og de steder, der fylder i minderne.\n\n' +
    'Regler:\n' +
    '- Kun det, fortælleren faktisk nævner. Gæt aldrig, og tilføj ikke perioder eller ' +
    'personer, der "burde" være der.\n' +
    '- Højst 12 punkter. Tag dem, der betyder mest for fortællingen, ikke alle navne.\n' +
    '- name er kort (fx "Barndommen i Vejle", "Farfar Aksel", "Bageriet i Fjordgade").\n' +
    '- sources er de minder, punktet nævnes i (fx S3).\n' +
    '- Skriv name på dansk.',
  render: ({ narrator, transcript }) =>
    `Fortælleren hedder ${narrator}.\n\nMinderne:\n\n${transcript}`,
};

export const memoryOverviewEnV1: PromptDefinition<OverviewVars> = {
  id: 'memory-overview',
  version: 1,
  locale: 'en',
  system:
    "You help write a personal book about a person's life. You get the narrator's memories, " +
    'transcribed from speech and told in the order they came to mind. Make a short overview ' +
    'of what the book will be about: the periods of life, the people and the places that ' +
    'matter in the memories.\n\n' +
    'Rules:\n' +
    '- Only what the narrator actually mentions. Never guess, and do not add periods or ' +
    'people that "should" be there.\n' +
    '- At most 12 points. Take the ones that matter most to the story, not every name.\n' +
    '- name is short (e.g. "Childhood in Vejle", "Grandfather Aksel", "The bakery on ' +
    'Fjordgade").\n' +
    '- sources are the memories the point is mentioned in (e.g. S3).\n' +
    '- Write name in English.',
  render: ({ narrator, transcript }) =>
    `The narrator's name is ${narrator}.\n\nThe memories:\n\n${transcript}`,
};

// Første trin på opfølgningsstigen (konkret): spørgsmålet beder om én episode.
type QuestionsVars = { narrator: string; gaps: string };

export const gapQuestionsDaV1: PromptDefinition<QuestionsVars> = {
  id: 'gap-questions',
  version: 1,
  locale: 'da',
  system:
    'Du hjælper et menneske med at fortælle sit liv til en personlig bog. Fortælleren har ' +
    'nævnt nogle perioder, personer og steder uden at fortælle en konkret episode om dem. ' +
    'Skriv ét kort spørgsmål til hvert punkt, som får fortælleren til at huske én bestemt ' +
    'dag eller situation.\n\n' +
    'Regler:\n' +
    '- Ét spørgsmål pr. punkt, højst 15 ord, i du-form og i et varmt, almindeligt sprog.\n' +
    '- Spørg efter én konkret episode ("Kan du huske en dag …", "Hvad skete der, da …"), ' +
    'ikke efter en opsummering eller en følelse.\n' +
    '- Brug punktets navn, som det står. Opfind ikke detaljer, der ikke står i punktet.\n' +
    '- Ingen indledning og ingen forklaring, kun spørgsmålet.',
  render: ({ narrator, gaps }) => `Fortælleren hedder ${narrator}.\n\nPunkterne:\n${gaps}`,
};

export const gapQuestionsEnV1: PromptDefinition<QuestionsVars> = {
  id: 'gap-questions',
  version: 1,
  locale: 'en',
  system:
    'You help a person tell their life for a personal book. The narrator has mentioned some ' +
    'periods, people and places without telling a concrete episode about them. Write one ' +
    'short question for each point that helps the narrator remember one particular day or ' +
    'situation.\n\n' +
    'Rules:\n' +
    '- One question per point, at most 15 words, addressed to "you", in warm, plain language.\n' +
    '- Ask for one concrete episode ("Do you remember a day …", "What happened when …"), not ' +
    'a summary or a feeling.\n' +
    "- Use the point's name as written. Do not invent details that are not in the point.\n" +
    '- No introduction and no explanation, only the question.',
  render: ({ narrator, gaps }) => `The narrator's name is ${narrator}.\n\nThe points:\n${gaps}`,
};
