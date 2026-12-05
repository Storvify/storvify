import Anthropic from '@anthropic-ai/sdk';
import { ENV } from 'varlock/env';

// docs/BOOK_PIPELINE.md: Opus til story bible, disposition og kapitler.
export const CLAUDE_MODEL = 'claude-opus-5-5';
// Haiku til små tekstopgaver, fx at dele afsnit i påstande (fase 5b).
export const HAIKU_MODEL = 'claude-haiku-5-5';

// USD pr. mio. tokens, til ai_usage. Cache som hos Opus: skriv 1,25x, læs 0,05x.
const PRICES: Record<
  string,
  { input: number; cacheWrite: number; cacheRead: number; output: number }
> = {
  [CLAUDE_MODEL]: { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  [HAIKU_MODEL]: { input: 0.1, cacheWrite: 0.125, cacheRead: 0.005, output: 0.5 },
};

export const claude = new Anthropic({ apiKey: ENV.ANTHROPIC_API_KEY });

// Marketing (AI-udkast til opslag) har sin egen nøgle, så forbruget kan ses og
// begrænses for sig i Anthropic Console, adskilt fra kundernes bøger.
export const marketingClaude = new Anthropic({ apiKey: ENV.ANTHROPIC_API_KEY_MARKETING });

/** Prisen for ét kald i USD, som ai_usage.cost gemmer den. En ukendt model (fallback) prissættes som Opus. */
export function claudeCost(
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens?: number | null;
    cache_read_input_tokens?: number | null;
  },
  model: string = CLAUDE_MODEL,
): string {
  const price = PRICES[model] ?? PRICES[CLAUDE_MODEL]!;
  const cost =
    (usage.input_tokens * price.input +
      (usage.cache_creation_input_tokens ?? 0) * price.cacheWrite +
      (usage.cache_read_input_tokens ?? 0) * price.cacheRead +
      usage.output_tokens * price.output) /
    1_000_000;
  return cost.toFixed(6);
}
