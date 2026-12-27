import type { Book } from '@storvify/shared';
import { describe, expect, it } from 'vitest';
import { bookRefetchInterval } from './hooks';

const book = (stage: string, done: number, total: number) =>
  ({ progress: { stage, actor: 'storvify' }, chapters: { done, total } }) as unknown as Book;

describe('bogen følges, mens den skrives', () => {
  it('spørger stadig, når alle kapitler er skrevet, men bogen ikke er gået videre til gennemlæsningen', () => {
    expect(bookRefetchInterval(book('writing', 6, 6))).toBe(5000);
    expect(bookRefetchInterval(book('review', 6, 6))).toBe(false);
  });
});
