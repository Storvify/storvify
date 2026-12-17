import { describe, expect, it } from 'vitest';
import { readerPages } from './chapters';

const words = (n: number) => Array.from({ length: n }, () => 'ord').join(' ');
const paragraphs = (prefix: string, sizes: number[]) =>
  sizes.map((size, i) => ({ id: `${prefix}${i + 1}`, text: words(size) }));

describe('readerPages', () => {
  it('giver hvert kapitel lige så mange sider som sidetallet og deler aldrig et afsnit', () => {
    const chapters = [
      // 600 ord giver 3 sider.
      { index: 0, wordCount: 600, paragraphs: paragraphs('a', [100, 100, 100, 100, 100, 100]) },
      // 200 ord giver 1 side.
      { index: 1, wordCount: 200, paragraphs: paragraphs('b', [120, 80]) },
    ];

    expect(readerPages(chapters)).toEqual([
      { chapterIndex: 0, paragraphIds: ['a1', 'a2'] },
      { chapterIndex: 0, paragraphIds: ['a3', 'a4'] },
      { chapterIndex: 0, paragraphIds: ['a5', 'a6'] },
      { chapterIndex: 1, paragraphIds: ['b1', 'b2'] },
    ]);
  });
});
