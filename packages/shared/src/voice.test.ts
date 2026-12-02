import { describe, expect, it } from 'vitest';
import { checkVoiceLevels, pickSampleAnswers, VOICE_SAMPLE_TARGET_SECONDS } from './voice';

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

describe('checkVoiceLevels', () => {
  // Tale med pauser: 70 % tale på voice dBFS og 30 % pauser på pause dBFS.
  const speech = (voice: number, pause: number) => [
    ...Array<number>(70).fill(voice),
    ...Array<number>(30).fill(pause),
  ];

  it('godkender tydelig tale i et stille rum', () => {
    expect(checkVoiceLevels(speech(-20, -60))).toBeNull();
  });

  it('afviser en stemme, der er for svag', () => {
    expect(checkVoiceLevels(speech(-48, -80))).toBe('quiet');
  });

  it('afviser en prøve, hvor støjen er næsten lige så høj som stemmen', () => {
    expect(checkVoiceLevels(speech(-20, -28))).toBe('noisy');
  });

  it('regner digital stilhed som meget stille, ikke som en fejl', () => {
    expect(checkVoiceLevels(speech(-20, -Infinity))).toBeNull();
  });
});
