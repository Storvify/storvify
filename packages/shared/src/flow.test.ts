import { describe, expect, it } from 'vitest';
import { resolveFlow, storyMethod } from './flow';
import { BookProgressSchema } from './progress';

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
