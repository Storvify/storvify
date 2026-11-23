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

/**
 * Et andet svar om det samme, som svarene også giver (et andet årstal, en
 * anden stavemåde). Jev har tjekket, at det står i svaret, og at det ikke kan
 * være rigtigt samtidig med faktum, så brugeren skal vælge.
 */
export const FactAlternativeSchema = z.object({
  value: z.string(),
  quote: z.string(),
  // Emnet, svaret hører til. Null for et minde i Fortæl frit.
  topicKey: z.string().nullable(),
});
export type FactAlternative = z.infer<typeof FactAlternativeSchema>;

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
  // Emnet, citatet kom fra. Defaults, så en ny app tåler en ældre api.
  topicKey: z.string().nullable().default(null),
  alternatives: z.array(FactAlternativeSchema).default([]),
  // Spørgsmålet til brugeren, når svarene siger forskellige ting ("Hvornår
  // mødte du Lene?"). Null uden alternativer.
  question: z.string().nullable().default(null),
  // Jevs bud på det rigtige svar: 0 er value, 1 og frem er alternatives.
  // Null, når Jev ikke er sikker; så vælger brugeren selv.
  suggested: z.number().int().min(0).nullable().default(null),
});
export type Fact = z.infer<typeof FactSchema>;

/**
 * De slags fakta, brugeren tjekker på fakta-siden: navne, steder og
 * tidspunkter. Begivenheder og citater bruges, når bogen skrives, men vises
 * ikke; dem, vi ikke kunne finde i svarene, kommer slet ikke med.
 */
export const CHECKED_FACT_KINDS = ['person', 'place', 'time'] as const satisfies FactKind[];
export type CheckedFactKind = (typeof CHECKED_FACT_KINDS)[number];

export function isCheckedKind(kind: FactKind): kind is CheckedFactKind {
  return (CHECKED_FACT_KINDS as readonly FactKind[]).includes(kind);
}

/**
 * Skal brugeren tage stilling til faktum, før bogen skrives? Ja, når vi ikke
 * fandt det i svarene, eller svarene siger forskellige ting, og brugeren ikke
 * har rettet eller bekræftet det endnu.
 */
export function inDoubt(
  fact: Pick<Fact, 'kind' | 'supported' | 'edited' | 'alternatives'>,
): boolean {
  return (
    isCheckedKind(fact.kind) &&
    !fact.edited &&
    (!fact.supported || fact.alternatives.length > 0)
  );
}

/** Første årstal i et faktum ("Foråret 1994" giver 1994), til tidslinjen. */
export function factYear(value: string): number | null {
  const match = /\b(1[89]\d\d|20\d\d)\b/.exec(value);
  return match ? Number(match[1]) : null;
}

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
