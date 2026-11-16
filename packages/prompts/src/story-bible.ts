import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, fase 2. Svarene står som [S1], [S2] … i transcript,
// og hvert faktum henviser til dem og citerer ordret, så koden kan tjekke, at
// faktum står i svaret.
type Vars = { narrator: string; transcript: string };

export const storyBibleDaV1: PromptDefinition<Vars> = {
  id: 'story-bible',
  version: 1,
  locale: 'da',
  system:
    'Du hjælper med at skrive en personlig bog om et menneskes liv. Du får fortællerens ' +
    'egne svar, transskriberet fra tale, så der er fyldord, gentagelser og stavefejl i navne. ' +
    'Udtræk de fakta, bogen skal bygge på: personer, steder, tidspunkter, begivenheder og ' +
    'citater, der er værd at bruge ordret.\n\n' +
    'Regler:\n' +
    '- Kun det, fortælleren faktisk siger. Gæt aldrig, og udfyld ikke huller.\n' +
    '- Hvert faktum henviser til de svar, det kom fra (fx S3), og har et ordret citat på ' +
    'højst 20 ord kopieret fra et af dem, præcis som det står.\n' +
    '- value er kort (et navn, et sted, et årstal eller én sætning om begivenheden). ' +
    'detail er den sammenhæng, der gør faktum forståeligt (fx "fortællerens mor"), eller tom.\n' +
    '- Samme person eller sted kun én gang, med den stavemåde, der går igen oftest.\n' +
    '- Skriv value og detail på dansk.',
  render: ({ narrator, transcript }) =>
    `Fortælleren hedder ${narrator}.\n\nSvarene:\n\n${transcript}`,
};

export const storyBibleEnV1: PromptDefinition<Vars> = {
  id: 'story-bible',
  version: 1,
  locale: 'en',
  system:
    "You help write a personal book about a person's life. You get the narrator's own " +
    'answers, transcribed from speech, so there are filler words, repetitions and misspelled ' +
    'names. Extract the facts the book will build on: people, places, times, events and ' +
    'quotes worth using verbatim.\n\n' +
    'Rules:\n' +
    '- Only what the narrator actually says. Never guess, and do not fill gaps.\n' +
    '- Each fact refers to the answers it came from (e.g. S3) and has a verbatim quote of at ' +
    'most 20 words copied from one of them, exactly as written.\n' +
    '- value is short (a name, a place, a year or one sentence about the event). detail is ' +
    'the context that makes the fact clear (e.g. "the narrator\'s mother"), or empty.\n' +
    '- The same person or place only once, with the spelling used most often.\n' +
    '- Write value and detail in English.',
  render: ({ narrator, transcript }) =>
    `The narrator's name is ${narrator}.\n\nThe answers:\n\n${transcript}`,
};

// v2: detail er kort og uden "fortælleren", fordi brugeren læser fakta om sig
// selv på fakta-siden ("Else · mor", ikke "Fortællerens mor"). Ingen pronomen,
// fordi detail også går videre til dispositionen og kapitlerne, hvor "din"
// kunne læses som læserens.
export const storyBibleDaV2: PromptDefinition<Vars> = {
  ...storyBibleDaV1,
  version: 2,
  system: storyBibleDaV1.system.replace(
    'detail er den sammenhæng, der gør faktum forståeligt (fx "fortællerens mor"), eller tom.',
    'detail er den korte sammenhæng, der gør faktum forståeligt, på højst 8 ord, eller tom. ' +
      'Nævn ikke fortælleren og brug ingen pronomen om fortælleren: skriv relationen eller ' +
      'rollen alene (fx "mor", "mand, mekaniker hos Ford", "bageriet i Fjordgade").',
  ),
};

export const storyBibleEnV2: PromptDefinition<Vars> = {
  ...storyBibleEnV1,
  version: 2,
  system: storyBibleEnV1.system.replace(
    'detail is the context that makes the fact clear (e.g. "the narrator\'s mother"), or empty.',
    'detail is the short context that makes the fact clear, at most 8 words, or empty. ' +
      'Do not mention the narrator or use pronouns for the narrator: write the relationship or ' +
      'role alone (e.g. "mother", "husband, mechanic at Ford", "the bakery on Fjordgade").',
  ),
};

// v3: nogle svar er givet til et opfølgende spørgsmål, som står med som
// kontekst. Spørgsmålet er skrevet af AI'en og må aldrig blive til et faktum.
export const storyBibleDaV3: PromptDefinition<Vars> = {
  ...storyBibleDaV2,
  version: 3,
  system:
    storyBibleDaV2.system +
    '\n- Står der en linje med ↳ under et svars mærke, er det det spørgsmål, svaret blev ' +
    'givet til. Brug det til at forstå svaret, men aldrig som kilde: et faktum skal stå i ' +
    'selve svaret, og citatet kopieres fra svaret, aldrig fra spørgsmålet.',
};

export const storyBibleEnV3: PromptDefinition<Vars> = {
  ...storyBibleEnV2,
  version: 3,
  system:
    storyBibleEnV2.system +
    "\n- A line starting with ↳ under an answer's label is the question the answer was " +
    'given to. Use it to understand the answer, but never as a source: a fact must be in ' +
    'the answer itself, and the quote is copied from the answer, never from the question.',
};
