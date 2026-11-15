import { describe, expect, it } from 'vitest';
import { pickSampleAnswers, VOICE_SAMPLE_TARGET_SECONDS } from './voice';

describe('pickSampleAnswers', () => {
  it('tager de længste svar først, indtil der er 120 sekunder', () => {
    const picked = pickSampleAnswers([
      { id: 'kort', durationMs: 20_000 },
      { id: 'lang', durationMs: 90_000 },
      { id: 'mellem', durationMs: 40_000 },
    ]);
    expect(picked).toEqual(['lang', 'mellem']);
  });

  it('vælger intet, når der er under 30 sekunder lyd', () => {
    expect(pickSampleAnswers([{ id: 'a', durationMs: 29_000 }])).toBeNull();
  });

  it('venter på hele prøven, når den ikke må være kortere end 120 sekunder', () => {
    const answers = [{ id: 'a', durationMs: 90_000 }];
    expect(pickSampleAnswers(answers, VOICE_SAMPLE_TARGET_SECONDS)).toBeNull();
    expect(pickSampleAnswers(answers)).toEqual(['a']);
  });
});
