import type { Book, BookStage } from '@storvify/shared';

/**
 * Bogens adresse: `/books/<kode>`, eller uuid'en for en bog, der endnu ikke
 * har en kode. Api'en tager imod begge.
 */
export function bookPath(book: Pick<Book, 'id' | 'code'>): string {
  return `/books/${book.code ?? book.id}`;
}

// Hvor i appen hvert trin i bogens flow foregår (docs/BOOK_FLOWS.md). Et nyt
// trin i @storvify/shared giver en typefejl her, indtil det har en side. Trin,
// der ikke er bygget endnu, viser storyflowet, hvor rejsen står.
const stagePaths = {
  setup: (book) => `${bookPath(book)}/setup/${book.setupStep ?? 'type'}`,
  interview: (book) => `${bookPath(book)}/story`,
  memories: (book) => `${bookPath(book)}/memories`,
  // Mens vi læser svarene, står ventetiden i overblikket. Bogen åbner også
  // dér, når fakta er klar til at blive tjekket: overblikket sender selv
  // videre til faktatjekket, hvis man venter dér, når de bliver klar, og
  // ellers står "Tjek fakta" ved trinnet.
  facts: (book) => `${bookPath(book)}/story`,
  // Kapitlerne lægges af sig selv, og ventetiden står i overblikket.
  outline: (book) => `${bookPath(book)}/story`,
  writing: (book) => `${bookPath(book)}/story`,
  review: (book) => `${bookPath(book)}/review`,
  // Mens kapitel 1 skrives, følger brugeren det på storyflowet.
  // Bogen åbner også dér, når kapitel 1 er klar; som ved fakta sender
  // overblikket selv videre til smagsprøven, hvis man venter dér.
  sample: (book) => `${bookPath(book)}/story`,
  // Oplæsningen følges på storyflowet, ligesom skrivningen.
  voicing: (book) => `${bookPath(book)}/story`,
  ready: (book) => `${bookPath(book)}/read`,
} satisfies Record<BookStage, (book: Book) => string>;

/**
 * Bogens eget overblik, som trinnene efter interviewet går tilbage til:
 * storyflowet, eller minderne i Fortæl frit, der ikke har et storyflow.
 */
export function bookOverviewPath(book: Book): string {
  return book.flow.includes('memories') ? `${bookPath(book)}/memories` : `${bookPath(book)}/story`;
}

/** Siden for bogens aktuelle trin, eller null når appen ikke kender trinnet. */
export function currentStagePath(book: Book): string | null {
  const stage = book.progress.stage;
  return stage === 'unknown' ? null : stagePaths[stage](book);
}
