import { LENGTH_TOLERANCE, type BookTemplateId, type Locale } from '@storvify/shared';

/**
 * Reglerne og rammerne for, hvordan en bog bygges (docs/BOOK_PIPELINE.md,
 * "Regler og rammer"). Ét sted, så skriveren, kvalitetsdommeren og
 * kodetjekket bruger de samme. Ændres en regel, får den en ny version, og
 * prompts, der bruger den, får også en ny version.
 *
 * check: hvem der håndhæver reglen. code = checkChapter i @storvify/shared,
 * judge = Opus-dommeren i fase 5c, facts = faktatjekket i fase 5b.
 */
export interface BookRule {
  id: string;
  check: 'code' | 'judge' | 'facts';
  text: Record<Locale, string>;
}

export const BOOK_RULES_VERSION = 2;

export const BOOK_RULES: BookRule[] = [
  {
    id: 'first-person',
    check: 'judge',
    text: {
      da: 'Skriv i jeg-form, som fortælleren selv. Det er fortælleren, der taler.',
      en: 'Write in the first person, as the narrator. It is the narrator who speaks.',
    },
  },
  {
    id: 'only-facts',
    check: 'facts',
    text: {
      da: 'Brug kun det, der står i fakta og svarene. Find aldrig på personer, steder, årstal, replikker eller følelser.',
      en: 'Use only what is in the facts and the answers. Never invent people, places, years, lines of dialogue or feelings.',
    },
  },
  {
    id: 'own-words',
    check: 'judge',
    text: {
      da: 'Brug fortællerens egne ord. Gode sætninger fra svarene må stå ordret i anførselstegn, og typiske vendinger og dialektord beholdes.',
      en: "Use the narrator's own words. Good sentences from the answers may stand verbatim in quotation marks, and typical phrases and dialect words are kept.",
    },
  },
  {
    id: 'scenes',
    check: 'judge',
    text: {
      da: 'Vis frem for at opsummere: scener med sted, tid, mennesker og sanser fra svarene.',
      en: 'Show rather than summarize: scenes with place, time, people and senses from the answers.',
    },
  },
  {
    id: 'no-moral',
    check: 'judge',
    text: {
      da: 'Ingen moral og ingen fortolkning af følelser. Fortællerens egne refleksioner må stå, men tilføj ikke nye.',
      en: "No moralizing and no interpreting feelings. The narrator's own reflections may stand, but add none.",
    },
  },
  {
    id: 'hard-topics',
    check: 'judge',
    text: {
      da: 'Svære emner (sygdom, død, konflikter) får præcis den vægt, fortælleren giver dem. Ingen nye detaljer om andre menneskers helbred eller privatliv.',
      en: "Hard topics (illness, death, conflicts) get exactly the weight the narrator gives them. No new details about other people's health or private life.",
    },
  },
  {
    id: 'chapter-shape',
    check: 'judge',
    text: {
      da: 'Hvert kapitel åbner i en konkret scene og slutter med noget, fortælleren selv har sagt, ikke med et resumé.',
      en: 'Each chapter opens in a concrete scene and ends with something the narrator has said, not with a summary.',
    },
  },
  {
    id: 'names',
    check: 'code',
    text: {
      da: 'Navne, steder og årstal staves præcis som i fakta.',
      en: 'Names, places and years are spelled exactly as in the facts.',
    },
  },
  {
    id: 'language',
    check: 'code',
    text: {
      da: 'Almindeligt, varmt dansk i korte og mellemlange sætninger. Ingen tankestreger og ingen pyntede vendinger som "et vidnesbyrd om" eller "i en verden hvor".',
      en: 'Plain, warm English in short and medium sentences. No dashes and no ornate phrases like "a testament to" or "in a world where".',
    },
  },
  // v2: med meget korte svar skrev modellen noter til forfatteren i teksten
  // ("[Her mangler svar fra …]"), og de kom med på smagsprøven og i
  // oplæsningen (#99). Kodetjekket fanger klammer (fundet "note").
  {
    id: 'no-notes',
    check: 'code',
    text: {
      da: 'Skriv kun bogens tekst. Aldrig noter, spørgsmål eller pladsholdere til forfatteren eller kunden, og aldrig klammer. Er der for lidt materiale, så skriv kortere end ordtallet.',
      en: 'Write only the text of the book. Never notes, questions or placeholders for the author or the customer, and never square brackets. If there is too little material, write shorter than the word count.',
    },
  },
  {
    id: 'length',
    check: 'code',
    text: {
      da: `Hold kapitlets ordtal inden for ${LENGTH_TOLERANCE * 100} %.`,
      en: `Keep the chapter's word count within ${LENGTH_TOLERANCE * 100}%.`,
    },
  },
];

/** Ord og tegn, kodetjekket afviser (reglen "language"). */
export const BANNED_PHRASES: Record<Locale, readonly string[]> = {
  da: [
    '—',
    '–',
    'vidnesbyrd om',
    'i en verden hvor',
    'tapet af',
    'livets rejse',
    'minderne strømmer',
  ],
  en: [
    '—',
    '–',
    'a testament to',
    'in a world where',
    'tapestry of',
    "life's journey",
    'memories flood',
  ],
};

/** Rammen pr. bogtype: hvordan bogen bygges, oven på de fælles regler. */
export const BOOK_FRAMES: Record<BookTemplateId, Record<Locale, string>> = {
  'one-chapter': {
    da: 'Én periode af livet fortalt godt, ikke hele livet kort. Bogen følger en tragt: scene, hverdag, mennesker, én episode, vendepunkt og til sidst mening.',
    en: 'One period of life told well, not the whole life in brief. The book follows a funnel: scene, everyday life, people, one episode, turning point and finally meaning.',
  },
  'life-story': {
    da: 'Hele livet i en bue fra barndom til i dag. Hver livsfase får sine bedste episoder, ikke en opremsning af årstal.',
    en: 'The whole life as an arc from childhood to today. Each phase of life gets its best episodes, not a list of years.',
  },
  legacy: {
    da: 'Skrevet til modtageren, som "du". Værdier og råd står altid i en episode fra fortællerens liv. Bogen slutter med en hilsen.',
    en: 'Written to the recipient, as "you". Values and advice always sit in an episode from the narrator\'s life. The book ends with a greeting.',
  },
  free: {
    da: 'Ingen fast ramme. Opbygningen er den disposition, fortælleren har valgt.',
    en: 'No fixed frame. The structure is the outline the narrator has chosen.',
  },
};

/** Reglerne og rammen som tekst til en prompt. */
export function renderBookRules(template: BookTemplateId, locale: Locale): string {
  const rules = BOOK_RULES.map((rule, i) => `${i + 1}. ${rule.text[locale]}`).join('\n');
  return `${rules}\n\n${BOOK_FRAMES[template][locale]}`;
}
