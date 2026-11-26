import { describe, expect, it } from 'vitest';
import { MAX_ANSWER_SECONDS, SaveAudioAnswerSchema } from './interview';

describe('lydsvar ved loftet', () => {
  // Optageren stopper ved loftet lidt for sent (10:01), og svaret kunne så aldrig gemmes.
  it('gemmer en optagelse, der er lidt over loftet, som loftet', () => {
    const parsed = SaveAudioAnswerSchema.parse({ topicKey: 'core', durationMs: '601000' });
    expect(parsed.durationMs).toBe(MAX_ANSWER_SECONDS * 1000);
  });
});
