import { describe, expect, it } from 'vitest';
import { enoughForBook, memoryMinutes, topicEnoughMinutes } from './memories';

describe('taletid i Fortæl frit', () => {
  it('tæller ord, så pauser ikke tæller med', () => {
    const words = Array.from({ length: 130 }, () => 'ord').join(' ');
    expect(memoryMinutes({ content: words, durationMs: 5 * 60_000 })).toBe(1);
  });

  it('tæller lydens længde, indtil den er transskriberet', () => {
    expect(memoryMinutes({ content: null, durationMs: 3 * 60_000 })).toBe(3);
  });
});

describe('nok til en guidet bog', () => {
  const topics = (...minutes: number[]) => minutes.map((m) => ({ told: m > 0, minutes: m }));

  it('kræver det samme i alt, uanset hvor mange emner bogen har', () => {
    // 10 sider er 45 minutter: 15 pr. emne med 3 emner, 5 med 9.
    expect(topicEnoughMinutes('one-chapter', 3)).toBe(15);
    expect(topicEnoughMinutes('one-chapter', 9)).toBe(5);
    // 70 % af 45 minutter er 31,5.
    expect(enoughForBook('one-chapter', topics(10, 10, 10))).toBe(false);
    expect(enoughForBook('one-chapter', topics(11, 11, 10))).toBe(true);
    expect(enoughForBook('one-chapter', topics(4, 4, 4, 4, 4, 4, 4, 4))).toBe(true);
  });

  it('kræver mere til en længere bog', () => {
    expect(enoughForBook('life-story', topics(11, 11, 10))).toBe(false);
  });

  it('lader ikke ét langt emne dække over de andre', () => {
    expect(enoughForBook('one-chapter', topics(60, 1, 1))).toBe(false);
  });

  it('kræver et svar under hvert emne', () => {
    expect(enoughForBook('one-chapter', topics(15, 15, 0))).toBe(false);
  });
});
