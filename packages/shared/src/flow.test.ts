import { describe, expect, it } from 'vitest';
import { resolveFlow, storyMethod } from './flow';
import { bookProgress, BookProgressSchema } from './progress';

describe("trin fra api'en", () => {
  it('et trin, appen ikke kender, bliver unknown i stedet for at fejle', () => {
    const progress = BookProgressSchema.parse({ stage: 'nyt-trin', percent: 50, actor: 'user' });
    expect(progress.stage).toBe('unknown');
  });
});

describe('bogens flow', () => {
  it('Fortæl frit har minder i stedet for interview', () => {
    const flow = resolveFlow({ method: storyMethod('free') });
    expect(flow).toContain('memories');
    expect(flow).not.toContain('interview');
  });
});

describe('fremskridt i Fortæl frit', () => {
  const progress = (memoryMinutes: number) =>
    bookProgress({ method: 'free', setupStep: null, memoryMinutes }).percent;

  it('følger taletiden og stopper ved trinnets vægt, når minimum er nået', () => {
    expect(progress(0)).toBe(5);
    expect(progress(22.5)).toBe(28);
    expect(progress(45)).toBe(50);
    expect(progress(90)).toBe(50);
  });
});

describe('fremskridt i story bible', () => {
  it("tæller indsamlingen med, og det er vores tur, mens AI'en læser", () => {
    expect(bookProgress({ method: 'guided', setupStep: null, factsStatus: 'extracting' })).toEqual({
      stage: 'facts',
      percent: 50,
      actor: 'storvify',
    });
  });
});

describe('fremskridt i dispositionen', () => {
  it("er vores tur, mens AI'en foreslår, og brugerens, når der skal vælges", () => {
    const progress = (outlineStatus: 'drafting' | 'choosing' | 'chosen') =>
      bookProgress({ method: 'guided', setupStep: null, factsStatus: 'approved', outlineStatus });
    expect(progress('drafting')).toEqual({ stage: 'outline', percent: 55, actor: 'storvify' });
    expect(progress('choosing').actor).toBe('user');
    expect(progress('chosen')).toEqual({ stage: 'writing', percent: 60, actor: 'storvify' });
  });
});

describe('fremskridt i skrivningen', () => {
  const progress = (done: number, locked = false) =>
    bookProgress({
      method: 'guided',
      setupStep: null,
      factsStatus: 'approved',
      outlineStatus: 'chosen',
      writing: { status: done === 4 ? 'written' : 'writing', done, total: 4, locked },
    });

  it('følger de skrevne kapitler, og brugeren læser bogen, når de er skrevet', () => {
    expect(progress(2)).toEqual({ stage: 'writing', percent: 68, actor: 'storvify' });
    expect(progress(4)).toEqual({ stage: 'review', percent: 75, actor: 'user' });
  });

  it('går til smagsprøven, når brugeren har godkendt og låst teksten', () => {
    expect(progress(4, true)).toEqual({ stage: 'sample', percent: 90, actor: 'user' });
  });

  it('er klar, når bogen er betalt, og stemmen er valgt', () => {
    const chosen = (readAloud: 'voice' | 'text' | null, paid: boolean) =>
      bookProgress({
        method: 'guided',
        setupStep: null,
        factsStatus: 'approved',
        outlineStatus: 'chosen',
        writing: { status: 'written', done: 4, total: 4, locked: true },
        readAloud,
        paid,
      });
    expect(chosen('voice', false)).toEqual({ stage: 'sample', percent: 90, actor: 'user' });
    // En gavebog er betalt, men venter stadig på stemmevalget.
    expect(chosen(null, true)).toEqual({ stage: 'sample', percent: 90, actor: 'user' });
    expect(chosen('text', true)).toEqual({ stage: 'ready', percent: 100, actor: 'user' });
  });
});
