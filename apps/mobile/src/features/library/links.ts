import { BOOK_STAGES, bookPath, type Book } from '@storvify/shared';
import { router, type Href } from 'expo-router';

/** Er bogen færdig? Trinnet afgør det, ikke status, som er 'ready' fra købet. */
export const isFinished = (book: Book) => book.progress.stage === 'ready';

/** En færdig bog åbnes på bogsiden, en anden på sit aktuelle trin. */
export const openBook = (book: Book) =>
  router.push((isFinished(book) ? bookPath(book, 'read') : bookPath(book)) as Href);

/**
 * Indtil skrivningen starter, tælles fortalte emner, derefter skrevne
 * kapitler, som på web. Et ukendt trin (ældre app) tæller kapitler.
 */
export function counted(book: Book): 'topics' | 'chapters' {
  const { stage } = book.progress;
  return stage !== 'unknown' && BOOK_STAGES.indexOf(stage) < BOOK_STAGES.indexOf('writing') ? 'topics' : 'chapters';
}
