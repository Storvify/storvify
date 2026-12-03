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

/**
 * Volapyk-tjekket før fakta (docs/BOOK_PIPELINE.md, "Volapyk-tjek"). Jev
 * giver hvert svar en sandsynlighed for, at det er en rigtig fortælling
 * (real). Under UNCLEAR_BELOW kan vi ikke læse svaret. Fylder de svar mere end
 * UNCLEAR_SHARE af ordene, er der for lidt at skrive ud fra, og bogen går
 * tilbage til fortælleren med svarene markeret. Et enkelt uklart svar i en
 * ellers god bog stopper ikke noget: Opus springer det bare over.
 *
 * Grænsen er målt med eval:unclear (30. nov. 2026) på opdigtede svar: 38
 * rigtige svar lå på 0,97-0,99 (også korte, dialekt og talesprog), 11 stykker
 * fyldtekst på 0,02-0,24. Andelen er et første bud.
 */
export const UNCLEAR_BELOW = 0.5;
export const UNCLEAR_SHARE = 0.2;

/** De svar, fortælleren skal se på igen. Tom, når bogen kan fortsætte. */
export function unclearAnswers(
  answers: { id: string; words: number; real: number }[],
): string[] {
  const unclear = answers.filter((answer) => answer.real < UNCLEAR_BELOW);
  const words = (list: { words: number }[]) => list.reduce((sum, a) => sum + a.words, 0);
  return words(unclear) > words(answers) * UNCLEAR_SHARE ? unclear.map((a) => a.id) : [];
}

/**
 * Nettet under Jevs tjek: giver svarene næsten ingen fakta, er der intet at
 * skrive en bog ud fra, uanset hvorfor. Rigtige bøger har givet 5-15 fakta pr.
 * 1.000 ord, fyldtekst 0-1,2 (målt 30. nov. 2026).
 */
export const MIN_FACTS_PER_1000_WORDS = 2;

export function tooFewFacts(facts: number, words: number): boolean {
  return facts < (words / 1000) * MIN_FACTS_PER_1000_WORDS;
}
