import { z } from 'zod';

/**
 * Story bible (docs/BOOK_PIPELINE.md, fase 2): fakta udtrukket af svarene og
 * minderne. Hvert faktum peger på de svar, det kom fra, og har et ordret citat
 * derfra. Brugeren retter og godkender, og derefter er story bible den eneste
 * sandhed, bogen må skrives ud fra (docs/DOMAIN.md).
 */

export const FactKindSchema = z.enum(['person', 'place', 'time', 'event', 'quote']);
export type FactKind = z.infer<typeof FactKindSchema>;

/** extracting: AI'en læser. review: brugeren retter. failed: kan startes igen. */
export const StoryBibleStatusSchema = z.enum(['extracting', 'review', 'approved', 'failed']);
export type StoryBibleStatus = z.infer<typeof StoryBibleStatusSchema>;

export const FactSchema = z.object({
  id: z.uuid(),
  kind: FactKindSchema,
  value: z.string(),
  detail: z.string().nullable(),
  // Ordret fra svaret. Findes citatet ikke i svaret, er faktum markeret.
  quote: z.string(),
  // false: citatet står ikke i svaret, så brugeren skal tjekke faktum.
  supported: z.boolean(),
  edited: z.boolean(),
});
export type Fact = z.infer<typeof FactSchema>;

export const BookFactsSchema = z.object({
  status: StoryBibleStatusSchema.nullable(),
  facts: z.array(FactSchema),
  // Hvornår AI'en gik i gang, mens den arbejder; ellers null. Ventesiden
  // bruger det til tidsestimatet. Default, så en ny app tåler en ældre api.
  startedAt: z.iso.datetime().nullable().default(null),
});
export type BookFacts = z.infer<typeof BookFactsSchema>;

export const UpdateFactSchema = z.object({
  value: z.string().trim().min(1).max(500),
  detail: z.string().trim().max(1000).nullable(),
});
export type UpdateFact = z.infer<typeof UpdateFactSchema>;

/**
 * Står citatet i svaret? Store og små bogstaver, tegnsætning og mellemrum
 * tæller ikke, fordi transskriptionen og AI'en sjældent er enige om dem.
 */
export function quoteInSource(quote: string, source: string): boolean {
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const needle = normalize(quote);
  return needle.length > 0 && normalize(source).includes(needle);
}
