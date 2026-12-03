import { describe, expect, it } from 'vitest';
import {
  enoughForBook,
  isPageChoice,
  memoryMinutes,
  minimumMinutes,
  recommendedPages,
  talkMinutes,
  topicEnoughMinutes,
} from './memories';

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

  it('ved valget af bogtype står den tid, der skal til, før bogen kan samles, rundet op', () => {
    // 70 % af 45 og 90 minutter er 31,5 og 63; Fortæl frit kræver hele
    // minimum på 45. Rundet op til nærmeste 10.
    expect(talkMinutes('one-chapter')).toBe(40);
    expect(talkMinutes('life-story')).toBe(70);
    expect(talkMinutes('free')).toBe(50);
  });
});

describe('anbefalet længde ved købet', () => {
  it('følger det fortalte i trin på 5 sider, mindst bogtypens og højst 15 sider mere', () => {
    // 4,5 minut pr. side: 70 minutter er 15,5 sider, rundet ned til 15.
    expect(recommendedPages('one-chapter', [70])).toBe(15);
    expect(recommendedPages('one-chapter', [10])).toBe(10);
    expect(recommendedPages('one-chapter', [600])).toBe(25);
  });

  // #127: hvert emne tæller højst med sit mål ved sidetallet, som i bookFill.
  it('et langt emne giver ikke flere sider, når de andre emner ikke har mere', () => {
    // 80 minutter i alt begge steder. Jævnt fordelt bærer det 15 sider (13,5
    // minut pr. emne); med 40 minutter under ét emne kun bogtypens 10.
    expect(recommendedPages('one-chapter', [16, 16, 16, 16, 16])).toBe(15);
    expect(recommendedPages('one-chapter', [40, 10, 10, 10, 10])).toBe(10);
    expect(isPageChoice('one-chapter', [40, 10, 10, 10, 10], 15)).toBe(false);
  });

  it('kan vælges fra bogtypens længde op til det anbefalede, i hele trin', () => {
    expect(isPageChoice('one-chapter', [70], 10)).toBe(true);
    expect(isPageChoice('one-chapter', [70], 15)).toBe(true);
    expect(isPageChoice('one-chapter', [70], 20)).toBe(false);
    expect(isPageChoice('one-chapter', [70], 12)).toBe(false);
    expect(isPageChoice('one-chapter', [70], 5)).toBe(false);
  });
});

describe('minutter mod et emnes minimum', () => {
  // Ringen om "Færdig" tæller sekunder. Et svar må ikke tælle mindre, når det
  // er transskriberet, så ringen hopper tilbage, medmindre der næsten intet blev sagt.
  it('tæller langsom tale med hele længden, men stilhed næsten ikke', () => {
    const slow = Array(350).fill('ord').join(' ');
    expect(minimumMinutes([{ text: slow, durationMs: 5 * 60_000 }])).toBe(5);
    expect(minimumMinutes([{ text: 'hej med dig', durationMs: 5 * 60_000 }])).toBe(3 / 60);
  });
});
