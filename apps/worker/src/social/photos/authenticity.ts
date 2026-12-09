import { z } from 'zod';
import { marketingClaude } from '../../ai/claude';
import { parse, type AiHooks } from '../../ai/steps';

const VerdictSchema = z.object({
  onlyRequested: z.boolean(),
  looksReal: z.boolean(),
});

/**
 * Ægthedstjekket efter en Flux-redigering: Claude Haiku ser originalen og det
 * redigerede foto. Er der ændret mere end bedt om, eller ligner det AI, er
 * svaret false, og grafikken bruger originalen.
 */
export async function looksAuthentic(
  hooks: AiHooks,
  original: string,
  edited: string,
  instruction: string,
): Promise<boolean> {
  const { output } = await parse(hooks, 'photo_authenticity', VerdictSchema, {
    haiku: true,
    effort: 'medium',
    maxTokens: 1000,
    // Marketings egen nøgle, adskilt fra bøgerne.
    client: marketingClaude,
    system:
      'Du kontrollerer redigerede fotos for Storvify. Ægthed er det vigtigste: et foto skal se ud som et rigtigt, uredigeret foto. Er du i tvivl, så svar false.',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Original:' },
          { type: 'image', source: { type: 'url', url: original } },
          { type: 'text', text: 'Redigeret:' },
          { type: 'image', source: { type: 'url', url: edited } },
          {
            type: 'text',
            text: `Instruksen var: "${instruction}". onlyRequested: er kun det, instruksen beder om, ændret, og er resten (motiv, komposition, farver, ting) det samme? looksReal: ser det redigerede foto stadig ægte ud, uden tegn på AI som forvrængede ting, plastikagtige flader, mærkelige hænder eller tekst, der ikke giver mening?`,
          },
        ],
      },
    ],
  });
  return output.onlyRequested && output.looksReal;
}
