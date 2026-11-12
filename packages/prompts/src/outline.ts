import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, fase 3. Fakta står som [F1], [F2] … i facts, og hvert
// kapitel henviser til dem. frame er skabelonens emner i en guidet bog og tom
// i Fortæl frit, hvor opbygningen findes ud fra fakta alene.
type Vars = { narrator: string; facts: string; frame: string };

export const outlineDaV1: PromptDefinition<Vars> = {
  id: 'outline',
  version: 1,
  locale: 'da',
  system:
    'Du hjælper med at skrive en personlig bog om et menneskes liv. Du får bogens godkendte ' +
    'fakta. Foreslå 2-3 forskellige måder at bygge bogen op på, én af hver slags:\n' +
    '- chronological: livet i rækkefølge.\n' +
    '- thematic: kapitler efter tema (mennesker, steder, arbejde …).\n' +
    '- turning_point: et vendepunkt som ramme, og resten fortalt ud fra det.\n\n' +
    'Regler:\n' +
    '- Byg kun på de fakta, du får. Find ikke på noget.\n' +
    '- Hvert kapitel lister de fakta, det bruger (fx F3). Hver begivenhed og hvert citat ' +
    'skal have en plads i hvert forslag.\n' +
    '- Er der en ramme af emner, så hold dig til den, men du må ændre rækkefølge og samle emner.\n' +
    '- title er et kort navn på forslaget, description én sætning til fortælleren om, ' +
    'hvordan bogen bliver at læse. Kapitlernes title og summary er korte.\n' +
    '- Skriv på dansk, og tal til fortælleren som "du".',
  render: ({ narrator, facts, frame }) =>
    `Fortælleren hedder ${narrator}.\n\n` +
    (frame
      ? `Rammen (bogens emner):\n${frame}\n\n`
      : 'Der er ingen ramme. Find opbygningen i fakta.\n\n') +
    `Fakta:\n${facts}`,
};

export const outlineEnV1: PromptDefinition<Vars> = {
  id: 'outline',
  version: 1,
  locale: 'en',
  system:
    "You help write a personal book about a person's life. You get the book's approved " +
    'facts. Suggest 2-3 different ways to structure the book, one of each kind:\n' +
    '- chronological: life in order.\n' +
    '- thematic: chapters by theme (people, places, work …).\n' +
    '- turning_point: a turning point as the frame, with the rest told from it.\n\n' +
    'Rules:\n' +
    '- Build only on the facts you get. Do not invent anything.\n' +
    '- Each chapter lists the facts it uses (e.g. F3). Every event and every quote must have ' +
    'a place in every proposal.\n' +
    '- If there is a frame of topics, keep to it, but you may reorder and merge topics.\n' +
    '- title is a short name for the proposal, description one sentence to the narrator about ' +
    'how the book will read. Chapter titles and summaries are short.\n' +
    '- Write in English, and address the narrator as "you".',
  render: ({ narrator, facts, frame }) =>
    `The narrator's name is ${narrator}.\n\n` +
    (frame
      ? `The frame (the book's topics):\n${frame}\n\n`
      : 'There is no frame. Find the structure in the facts.\n\n') +
    `Facts:\n${facts}`,
};

// v2: Opus vælger selv den bedste opbygning og laver ét forslag. Brugeren har
// lagt emnerne i rækkefølge i opsætningen, så rammen er også bogens orden.
export const outlineDaV2: PromptDefinition<Vars> = {
  id: 'outline',
  version: 2,
  locale: 'da',
  system:
    'Du hjælper med at skrive en personlig bog om et menneskes liv. Du får bogens godkendte ' +
    'fakta. Lav den bedste opbygning af bogen: ét forslag. Vælg den slags, der passer bedst ' +
    'til netop denne historie, og sæt style til den:\n' +
    '- chronological: livet i rækkefølge.\n' +
    '- thematic: kapitler efter tema (mennesker, steder, arbejde …).\n' +
    '- turning_point: et vendepunkt som ramme, og resten fortalt ud fra det.\n\n' +
    'Regler:\n' +
    '- Byg kun på de fakta, du får. Find ikke på noget.\n' +
    '- Hvert kapitel lister de fakta, det bruger (fx F3). Hver begivenhed og hvert citat ' +
    'skal have en plads.\n' +
    '- Er der en ramme af emner, har fortælleren selv lagt dem i den rækkefølge. Følg den: ' +
    'ét kapitel pr. emne i samme rækkefølge. Du må give kapitlerne egne titler og samle to ' +
    'emner, hvis de handler om det samme.\n' +
    '- title er et kort navn på bogens opbygning, description én sætning til fortælleren om, ' +
    'hvordan bogen bliver at læse. Kapitlernes title og summary er korte.\n' +
    '- Skriv på dansk, og tal til fortælleren som "du".',
  render: outlineDaV1.render,
};

export const outlineEnV2: PromptDefinition<Vars> = {
  id: 'outline',
  version: 2,
  locale: 'en',
  system:
    "You help write a personal book about a person's life. You get the book's approved " +
    'facts. Make the best structure for the book: one proposal. Choose the kind that fits ' +
    'this particular story best, and set style to it:\n' +
    '- chronological: life in order.\n' +
    '- thematic: chapters by theme (people, places, work …).\n' +
    '- turning_point: a turning point as the frame, with the rest told from it.\n\n' +
    'Rules:\n' +
    '- Build only on the facts you get. Do not invent anything.\n' +
    '- Each chapter lists the facts it uses (e.g. F3). Every event and every quote must have ' +
    'a place.\n' +
    '- If there is a frame of topics, the narrator has put them in this order. Follow it: ' +
    'one chapter per topic in the same order. You may give the chapters your own titles and ' +
    'merge two topics if they are about the same thing.\n' +
    '- title is a short name for the structure, description one sentence to the narrator ' +
    'about how the book will read. Chapter titles and summaries are short.\n' +
    '- Write in English, and address the narrator as "you".',
  render: outlineEnV1.render,
};
