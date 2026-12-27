import { expect, it } from 'vitest';
import { audioSrc } from './audio-src';

const file = 'https://x.supabase.co/storage/v1/object/sign/audio/b1/ida.mp3';

// Fejlen: smagsprøven hentes hvert 3. sekund, mens en stemme laves, og hver
// hentning signerer lyden på ny. Fik afspilleren den nye URL, startede lyden forfra.
it('beholder URL’en, når den samme fil er signeret igen', () => {
  expect(audioSrc(`${file}?token=a`, `${file}?token=b`)).toBe(`${file}?token=a`);
});

it('skifter, når det er en anden fil, eller lyden er væk', () => {
  const other = 'https://x.supabase.co/storage/v1/object/sign/audio/b1/mads.mp3?token=c';
  expect(audioSrc(`${file}?token=a`, other)).toBe(other);
  expect(audioSrc(`${file}?token=a`, null)).toBe(null);
  expect(audioSrc(null, `${file}?token=b`)).toBe(`${file}?token=b`);
});
