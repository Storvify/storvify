import { expect, it } from 'vitest';
import { readByText } from './book-card';
import type { Book } from './book';

const t = ((key: string, values?: { name: string }) => (values ? `${key} ${values.name}` : key)) as never;
const book = (value: Partial<Book>) => value as Book;

it('kun fortælleren får at vide, at bogen er læst op med "din stemme"', () => {
  expect(readByText('own', book({ role: 'creator', sharedBy: null }), t)).toBe('player.ownVoice');
  expect(readByText('own', book({ role: 'recipient', sharedBy: 'Inger' }), t)).toBe('player.stockVoice Inger');
  // Uden navn, og når bogen er givet videre.
  expect(readByText('own', book({ role: 'recipient', keeper: true, sharedBy: null }), t)).toBe('player.narratorVoice');
});
