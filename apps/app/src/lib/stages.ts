import type { Book, BookStage } from '@storvify/shared';

// Hvor i appen hvert trin i bogens flow foregår (docs/BOOK_FLOWS.md). Et nyt
// trin i @storvify/shared giver en typefejl her, indtil det har en side. Trin,
// der ikke er bygget endnu, viser storyflowet, hvor rejsen står.
const stagePaths = {
  setup: (book) => `/books/${book.id}/setup/${book.setupStep ?? 'type'}`,
  interview: (book) => `/books/${book.id}/story`,
  memories: (book) => `/books/${book.id}/memories`,
  facts: (book) => `/books/${book.id}/facts`,
  outline: (book) => `/books/${book.id}/outline`,
  writing: (book) => `/books/${book.id}/story`,
  review: (book) => `/books/${book.id}/review`,
  voice: (book) => `/books/${book.id}/story`,
  sample: (book) => `/books/${book.id}/sample`,
  ready: (book) => `/books/${book.id}/read`,
} satisfies Record<BookStage, (book: Book) => string>;

/**
 * Bogens eget overblik, som trinnene efter interviewet går tilbage til:
 * storyflowet, eller minderne i Fortæl frit, der ikke har et storyflow.
 */
export function bookOverviewPath(book: Book): string {
  return book.flow.includes('memories') ? `/books/${book.id}/memories` : `/books/${book.id}/story`;
}

/** Siden for bogens aktuelle trin, eller null når appen ikke kender trinnet. */
export function currentStagePath(book: Book): string | null {
  const stage = book.progress.stage;
  return stage === 'unknown' ? null : stagePaths[stage](book);
}
