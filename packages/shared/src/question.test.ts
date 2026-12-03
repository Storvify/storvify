import { describe, expect, it } from 'vitest';
import { missingPrompts } from './question';

// Et aktivt reservespørgsmål på dansk, med de ledetråde og oversættelser testen giver det.
const reserve = (prompts: string[], translations: { locale: 'en'; prompts: string[] }[] = []) => ({
  locale: 'da' as const,
  topicKey: 'childhood',
  topicQuestion: 0,
  prompts,
  archivedAt: null as string | null,
  translations: translations.map((translation) => ({
    ...translation,
    text: 'What could you see from your window?',
    status: 'machine' as const,
    stale: false,
  })),
});

describe('ledetråde, der mangler i spørgsmålsbanken (#111)', () => {
  it('et reservespørgsmål mangler ledetråde på de sprog, hvor det står uden', () => {
    // Ledetråde på dansk og i den engelske oversættelse.
    expect(
      missingPrompts(reserve(['Et sted', 'En lyd'], [{ locale: 'en', prompts: ['A place', 'A sound'] }])),
    ).toEqual([]);
    // Ingen på dansk, og ikke oversat endnu.
    expect(missingPrompts(reserve([]))).toEqual(['da']);
    // Dansk har, den engelske oversættelse har ikke.
    expect(missingPrompts(reserve(['Et sted'], [{ locale: 'en', prompts: [] }]))).toEqual(['en']);
    // Ingen af dem har.
    expect(missingPrompts(reserve([], [{ locale: 'en', prompts: [] }]))).toEqual(['da', 'en']);
  });

  it('spørgsmål, interviewet ikke stiller som reserve, mangler ingen', () => {
    // Ikke koblet til et hovedspørgsmål.
    expect(missingPrompts({ ...reserve([]), topicKey: null, topicQuestion: null })).toEqual([]);
    // Arkiveret.
    expect(missingPrompts({ ...reserve([]), archivedAt: '2026-11-01T10:00:00.000Z' })).toEqual([]);
  });
});
