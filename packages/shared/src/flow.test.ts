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
    expect(progress('chosen')).toEqual({ stage: 'sample', percent: 60, actor: 'storvify' });
  });
});

describe('betalingsmuren', () => {
  const progress = (
    done: number,
    { paid = false, readAloud = null, locked = false }: { paid?: boolean; readAloud?: 'voice' | 'text' | null; locked?: boolean } = {},
  ) =>
    bookProgress({
      method: 'guided',
      setupStep: null,
      factsStatus: 'approved',
      outlineStatus: 'chosen',
      writing: { status: done === 4 ? 'written' : 'writing', done, total: 4, locked },
      readAloud,
      paid,
    });

  it('viser smagsprøven, så snart kapitel 1 er skrevet, og ikke resten før købet', () => {
    expect(progress(0)).toEqual({ stage: 'sample', percent: 60, actor: 'storvify' });
    expect(progress(1)).toEqual({ stage: 'sample', percent: 60, actor: 'user' });
    // En bog fra før muren, der er skrevet færdig, står også ved købet.
    expect(progress(4, { readAloud: 'voice' })).toEqual({ stage: 'sample', percent: 60, actor: 'user' });
  });

  it('skriver resten efter købet, og brugeren læser bogen, når den er skrevet', () => {
    expect(progress(2, { paid: true, readAloud: 'text' })).toEqual({
      stage: 'writing',
      percent: 78,
      actor: 'storvify',
    });
    expect(progress(4, { paid: true, readAloud: 'text' })).toEqual({ stage: 'review', percent: 85, actor: 'user' });
    expect(progress(4, { paid: true, readAloud: 'text', locked: true })).toEqual({
      stage: 'ready',
      percent: 100,
      actor: 'user',
    });
  });

  it('en gavebog er betalt, men venter stadig på stemmevalget', () => {
    expect(progress(1, { paid: true })).toEqual({ stage: 'sample', percent: 60, actor: 'user' });
  });
});

describe('oplæsningen', () => {
  const written = {
    method: 'guided' as const,
    setupStep: null,
    factsStatus: 'approved' as const,
    outlineStatus: 'chosen' as const,
    writing: { status: 'written' as const, done: 3, total: 3, locked: true },
    readAloud: 'voice' as const,
    paid: true,
  };

  it('er vores tur, mens kapitlerne læses op, og klar uden lydbog fra før', () => {
    expect(bookProgress({ ...written, audio: { done: 1, total: 3 } })).toEqual({
      stage: 'voicing',
      percent: 97,
      actor: 'storvify',
    });
    // Et afsnit, der ikke kunne læses op, venter på brugeren.
    expect(bookProgress({ ...written, audio: { done: 2, total: 3, blocked: 1 } }).actor).toBe('user');
    expect(bookProgress({ ...written, audio: null }).stage).toBe('ready');
    expect(bookProgress({ ...written, audio: { done: 3, total: 3 } }).stage).toBe('ready');
  });
});
