import { describe, expect, it } from 'vitest';
import {
  audioBudget,
  audioSegments,
  currentSentence,
  joinTimings,
  MAX_SEGMENT_CHARS,
  sentences,
  type ChapterWord,
} from './book-audio';

const chapter = {
  title: 'Sommeren',
  paragraphs: [{ id: 'p1', text: 'Vi boede ved fjorden. Hun sagde: "Kom hjem!" Og jeg kom' }],
};

describe('sentences', () => {
  it('deler titlen og afsnittene i sætninger med deres placering', () => {
    expect(sentences(chapter)).toEqual([
      { paragraphId: 'title', from: 0, to: 8, text: 'Sommeren' },
      { paragraphId: 'p1', from: 0, to: 21, text: 'Vi boede ved fjorden.' },
      { paragraphId: 'p1', from: 22, to: 44, text: 'Hun sagde: "Kom hjem!"' },
      { paragraphId: 'p1', from: 45, to: 55, text: 'Og jeg kom' },
    ]);
  });
});

describe('currentSentence', () => {
  it('er sætningen med det første ord, der ikke er slut, og den sidste efter lyden', () => {
    const list = sentences(chapter);
    const words: ChapterWord[] = [
      { paragraphId: 'title', from: 0, to: 8, start: 0, end: 1 },
      { paragraphId: 'p1', from: 0, to: 2, start: 1.5, end: 1.8 },
      { paragraphId: 'p1', from: 22, to: 25, start: 4, end: 4.3 },
    ];
    expect(currentSentence(list, words, 0.5)).toBe(0);
    expect(currentSentence(list, words, 1.2)).toBe(1);
    expect(currentSentence(list, words, 3)).toBe(2);
    expect(currentSentence(list, words, 99)).toBe(2);
  });
});

describe('audioSegments', () => {
  it('gør titlen og hvert afsnit til et segment og deler lange afsnit ved en sætning', () => {
    const sentence = 'Vi boede over bageriet i Fjordgade. ';
    const long = sentence.repeat(Math.ceil((MAX_SEGMENT_CHARS + 100) / sentence.length));
    const segments = audioSegments({
      title: 'Barndommen',
      content: [
        { id: 'p1', text: 'Jeg blev født i 1948.' },
        { id: 'p2', text: long },
      ],
    });
    expect(segments[0]).toEqual({ paragraphId: 'title', offset: 0, text: 'Barndommen' });
    expect(segments[1]).toEqual({ paragraphId: 'p1', offset: 0, text: 'Jeg blev født i 1948.' });
    const parts = segments.filter((s) => s.paragraphId === 'p2');
    expect(parts.length).toBe(2);
    expect(parts.every((p) => p.text.length <= MAX_SEGMENT_CHARS)).toBe(true);
    expect(parts[0]!.text.endsWith('.')).toBe(true);
    // Afsnittet er den samme sætning gentaget, så offset tjekkes mod resten af afsnittet.
    expect(long.slice(parts[1]!.offset)).toBe(parts[1]!.text);
  });
});

describe('joinTimings', () => {
  it('forskyder tiderne med de foregående segmenters længde og tegnene med segmentets offset', () => {
    const words = joinTimings([
      { paragraphId: 'title', offset: 0, durationMs: 1500, words: [{ from: 0, to: 4, start: 0.1, end: 0.6 }] },
      { paragraphId: 'p1', offset: 10, durationMs: 2000, words: [{ from: 0, to: 3, start: 0.2, end: 0.5 }] },
    ]);
    expect(words).toEqual([
      { paragraphId: 'title', from: 0, to: 4, start: 0.1, end: 0.6 },
      { paragraphId: 'p1', from: 10, to: 13, start: 1.7, end: 2 },
    ]);
  });
});

describe('audioBudget', () => {
  it('er den forventede pris for bogens tegn plus 20 %', () => {
    expect(audioBudget(10_000)).toBeCloseTo(3.6);
  });
});
