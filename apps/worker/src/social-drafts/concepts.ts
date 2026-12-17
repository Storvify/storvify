import { z } from 'zod';

// Så mange koncepter pr. opslag laver den kreative direktør, så Jev har
// noget at vælge imellem.
export const CONCEPTS_PER_POST = 2;

// Det, Claude svarer med i første trin: koncepter, ikke færdige opslag.
export const ConceptsSchema = z.object({
  concepts: z.array(
    z.object({
      format: z.enum(['image', 'reel', 'carousel', 'audio']),
      technique: z.string(),
      hook: z.string(),
      idea: z.string(),
      visual: z.string(),
      bookId: z.string(),
      ideaId: z.string(),
      campaignId: z.string(),
    }),
  ),
});
export type Concept = z.infer<typeof ConceptsSchema>['concepts'][number];

/**
 * De count stærkeste koncepter. Kampagnerne skal have omkring halvdelen af
 * ugen (prompten), så de bedste kampagnekoncepter tages først, op til
 * halvdelen, og resten fyldes op med de bedste af alle. Rækkefølgen er efter
 * score.
 */
export function pickConcepts<T extends { campaignId: string }>(
  scored: { concept: T; score: number }[],
  count: number,
): T[] {
  const byScore = [...scored].sort((a, b) => b.score - a.score);
  const campaign = byScore.filter((s) => s.concept.campaignId).slice(0, Math.ceil(count / 2));
  const rest = byScore.filter((s) => !campaign.includes(s)).slice(0, count - campaign.length);
  return [...campaign, ...rest].sort((a, b) => b.score - a.score).map((s) => s.concept);
}

/** Koncepterne som linjer i skribentens prompt. */
export function conceptLines(concepts: Concept[]): string {
  return concepts
    .map(
      (c, i) =>
        `${i + 1}. [${c.format}] ${c.hook}\n   Greb: ${c.technique}\n   Idé: ${c.idea}\n   Man ser: ${c.visual}` +
        `${c.bookId ? `\n   bookId: ${c.bookId}` : ''}${c.ideaId ? `\n   ideaId: ${c.ideaId}` : ''}${c.campaignId ? `\n   campaignId: ${c.campaignId}` : ''}`,
    )
    .join('\n');
}
