import { describe, expect, it } from 'vitest';
import { bookMinutes } from './memories';
import { BASE_PAGES, bookPages, extraPagesPrice, writingWords } from './pricing';

describe('pris efter sidetal', () => {
  it('koster intet ekstra for grundproduktets 10 sider', () => {
    expect(extraPagesPrice(bookPages('one-chapter') - BASE_PAGES)).toBe(0);
  });

  it('lægger 10 sider mere til Livshistoriens 20 sider', () => {
    expect(extraPagesPrice(bookPages('life-story') - BASE_PAGES)).toBe(49);
  });

  it('vælger den billigste kombination af trin', () => {
    // Det mindste trin er 5 sider, så selv 1 side ekstra koster et helt trin.
    expect(extraPagesPrice(1)).toBe(29);
    expect(extraPagesPrice(5)).toBe(29);
    // 7 sider: 10 er billigere end 5 + 5.
    expect(extraPagesPrice(7)).toBe(49);
    expect(extraPagesPrice(8)).toBe(49);
    expect(extraPagesPrice(20)).toBe(98);
  });
});

describe('ekstra sider fra en gave', () => {
  it('gør bogen længere: flere sider, mere at fortælle og flere ord at skrive', () => {
    expect(bookPages('one-chapter', 5)).toBe(15);
    expect(bookMinutes('one-chapter', 10)).toBe(2 * bookMinutes('one-chapter'));
    expect(writingWords('one-chapter', 10)).toBe(writingWords('life-story'));
  });
});
