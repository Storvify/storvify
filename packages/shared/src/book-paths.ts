import type { Book } from './book';
import type { BookStage } from './flow';

// Bogens adresser i apps/app og apps/mobile. Webappens router og mobilens
// filruter (Expo Router) har de samme stier, så et segment kun står ét sted.

/** Bogens undersider: `/books/<bog>/<side>`. */
export type BookPage =
  | 'setup'
  | 'story'
  | 'interview'
  | 'topics'
  | 'memories'
  | 'facts'
  | 'outline'
  | 'review'
  | 'answers'
  | 'sample'
  | 'buy'
  | 'pay'
  | 'read'
  | 'listen'
  | 'voicing';

/**
 * Bogens adresse: `/books/<kode>`, eller uuid'en for en bog, der endnu ikke
 * har en kode. Api'en tager imod begge. En tekst bruges, som den er (id'et fra
 * adressen, eller `:id` i router.tsx).
 */
export function bookPath(book: string | Pick<Book, 'id' | 'code'>, page?: BookPage, sub?: string | number): string {
  const base = `/books/${typeof book === 'string' ? book : (book.code ?? book.id)}`;
  return [base, page, sub].filter((part) => part !== undefined).join('/');
}

/** Opsætningen af en ny bog, evt. på et bestemt trin. */
export function newBookPath(step?: string): string {
  return step === undefined ? '/books/create' : `/books/create/${step}`;
}

// Hvor i appen hvert trin i bogens flow foregår (docs/BOOK_FLOWS.md). Et nyt
// trin i flow.ts giver en typefejl her, indtil det har en side. Trin,
// der ikke er bygget endnu, viser storyflowet, hvor rejsen står.
const stagePaths = {
  setup: (book) => bookPath(book, 'setup', book.setupStep ?? 'type'),
  interview: (book) => bookPath(book, 'story'),
  memories: (book) => bookPath(book, 'memories'),
  // Mens vi læser svarene, står ventetiden i overblikket. Er fakta klar til
  // at blive tjekket, åbner bogen direkte på faktatjekket.
  facts: (book) => bookPath(book, book.progress.actor === 'storvify' ? 'story' : 'facts'),
  // Kapitlerne lægges af sig selv, og ventetiden står i overblikket.
  outline: (book) => bookPath(book, 'story'),
  writing: (book) => bookPath(book, 'story'),
  review: (book) => bookPath(book, 'review'),
  // Mens kapitel 1 skrives, følger brugeren det på storyflowet. Er kapitel 1
  // klar, åbner bogen direkte på smagsprøven.
  sample: (book) => bookPath(book, book.progress.actor === 'storvify' ? 'story' : 'sample'),
  // Oplæsningen følges på storyflowet, ligesom skrivningen.
  voicing: (book) => bookPath(book, 'story'),
  ready: (book) => bookPath(book, 'read'),
} satisfies Record<BookStage, (book: Book) => string>;

/**
 * Bogens eget overblik, som trinnene efter interviewet går tilbage til:
 * storyflowet, eller minderne i Fortæl frit, der ikke har et storyflow.
 */
export function bookOverviewPath(book: Book): string {
  return bookPath(book, book.flow.includes('memories') ? 'memories' : 'story');
}

/** Siden for bogens aktuelle trin, eller null når appen ikke kender trinnet. */
export function currentStagePath(book: Book): string | null {
  const stage = book.progress.stage;
  return stage === 'unknown' ? null : stagePaths[stage](book);
}
