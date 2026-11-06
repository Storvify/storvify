import Anthropic from '@anthropic-ai/sdk';
import { ENV } from 'varlock/env';

// docs/BOOK_PIPELINE.md: Opus til story bible, disposition og kapitler.
export const CLAUDE_MODEL = 'claude-opus-5-5';

// USD pr. mio. tokens (Claude Opus 5.5), til ai_usage.
const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 };

export const claude = new Anthropic({ apiKey: ENV.ANTHROPIC_API_KEY });

/** Prisen for ét kald i USD, som ai_usage.cost gemmer den. */
export function claudeCost(usage: {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}): string {
  const cost =
    (usage.input_tokens * PRICE.input +
      (usage.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
      (usage.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
      usage.output_tokens * PRICE.output) /
    1_000_000;
  return cost.toFixed(6);
}
