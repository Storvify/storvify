import { z } from 'zod';
import { marketingClaude } from '../../ai/claude';
import { parse, type AiHooks } from '../../ai/steps';

const DescriptionSchema = z.object({
  description: z.string(),
  hasPeople: z.boolean(),
});

/**
 * Claude Haiku ser et nyt foto i biblioteket og foreslår beskrivelsen, som
 * Claude vælger fotos ud fra i ugens udkast, og om der er mennesker på det.
 * Den, der uploadede, kan rette begge dele i admin.
 */
export async function describePhoto(hooks: AiHooks, url: string): Promise<{ description: string; hasPeople: boolean }> {
  const { output } = await parse(hooks, 'photo_describe', DescriptionSchema, {
    haiku: true,
    maxTokens: 1000,
    // Marketings egen nøgle, adskilt fra bøgerne.
    client: marketingClaude,
    system:
      'Du beskriver fotos til Storvifys fotobibliotek. Storvify laver bøger om et menneskes liv, og fotoene bruges som baggrund i opslag på Facebook og Instagram.',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'url', url } },
          {
            type: 'text',
            text: 'Beskriv fotoet på dansk i 1-2 korte sætninger: hvad det viser, lyset og stemningen, og hvor der er rolig plads til tekst (venstre, højre, top eller bund). hasPeople er true, hvis der er et menneske eller en del af et menneske (fx hænder) på fotoet.',
          },
        ],
      },
    ],
  });
  return { description: output.description.trim(), hasPeople: output.hasPeople };
}
