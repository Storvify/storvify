import { z } from 'zod';
import type { FactKind } from './facts';

/**
 * Disposition (docs/BOOK_PIPELINE.md, fase 3): 2-3 forslag til bogens
 * opbygning ud fra den godkendte story bible. Hvert kapitel lister de fakta,
 * det skal bruge. Brugeren vælger, for fortællebuen er smag.
 */

export const OutlineStyleSchema = z.enum(['chronological', 'thematic', 'turning_point']);
export type OutlineStyle = z.infer<typeof OutlineStyleSchema>;

/** drafting: AI'en foreslår. choosing: brugeren vælger. failed: kan startes igen. */
export const OutlineStatusSchema = z.enum(['drafting', 'choosing', 'chosen', 'failed']);
export type OutlineStatus = z.infer<typeof OutlineStatusSchema>;

export const OutlineChapterSchema = z.object({
  title: z.string(),
  summary: z.string(),
  factIds: z.array(z.uuid()),
});

export const OutlineProposalSchema = z.object({
  style: OutlineStyleSchema,
  title: z.string(),
  description: z.string(),
  chapters: z.array(OutlineChapterSchema),
});
export type OutlineProposal = z.infer<typeof OutlineProposalSchema>;

export const BookOutlineSchema = z.object({
  status: OutlineStatusSchema.nullable(),
  proposals: z.array(OutlineProposalSchema),
  chosen: z.number().int().min(0).nullable(),
  // Hvornår forslagene blev startet (drafting), eller hvornår et forslag blev
  // valgt, og kapitel 1 gik i gang (chosen); ellers null. Overblikket bruger
  // det til tidsestimatet. Default, så en ny app tåler en ældre api.
  startedAt: z.iso.datetime().nullable().default(null),
});
export type BookOutline = z.infer<typeof BookOutlineSchema>;

export const ChooseOutlineSchema = z.object({ index: z.number().int().min(0) });
export type ChooseOutline = z.infer<typeof ChooseOutlineSchema>;

// Personer, steder og tidspunkter kan nævnes i forbifarten. Begivenheder og
// fortællerens egne ord er det, bogen er bygget af, så de skal have en plads.
const MUST_BE_PLACED: readonly FactKind[] = ['event', 'quote'];

/** De begivenheder og citater, et forslag ikke har placeret i et kapitel. */
export function unplacedFacts<T extends { id: string; kind: FactKind }>(
  proposal: Pick<OutlineProposal, 'chapters'>,
  facts: readonly T[],
): T[] {
  const placed = new Set(proposal.chapters.flatMap((chapter) => chapter.factIds));
  return facts.filter((fact) => MUST_BE_PLACED.includes(fact.kind) && !placed.has(fact.id));
}
