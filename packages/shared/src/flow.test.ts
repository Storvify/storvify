import { describe, expect, it } from 'vitest';
import { BookProgressSchema } from './progress';

describe('trin fra api\'en', () => {
  it('et trin, appen ikke kender, bliver unknown i stedet for at fejle', () => {
    const progress = BookProgressSchema.parse({ stage: 'nyt-trin', percent: 50, actor: 'user' });
    expect(progress.stage).toBe('unknown');
  });
});
