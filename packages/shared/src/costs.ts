import { z } from 'zod';

// Hvad en bog koster os, og hvad vi tjener på den (#107). Beløb er i øre
// (DKK), undtagen AI-prisen, som ai_usage gemmer i USD.

/**
 * Fast kurs, som AI-forbruget (gemt i USD) regnes om til kroner med. Kun et
 * overslag til os, så den rettes i hånden. Sat 26. nov. 2026.
 */
export const USD_TO_DKK = 6.8;

/** Momsen, som er med i det, kunden betaler. */
export const VAT_RATE = 0.25;

/**
 * Stripes gebyr pr. betaling: standardprisen for kort fra EØS. Et overslag;
 * det rigtige gebyr gemmes ikke. Sat 5. dec. 2026.
 */
export const STRIPE_FEE = { percent: 0.015, fixed: 180 } as const;

/**
 * Apples og Googles andel af et salg i mobilappen (docs/DOMAIN.md, "Køb i
 * mobilappen"). Regnes af beløbet inkl. moms, til Apple har svaret på, om det
 * er med eller uden. Sat 22. dec. 2026.
 */
export const STORE_FEE = 0.1;

/** USD til øre med den faste kurs. */
export const usdToOre = (usd: number) => Math.round(usd * USD_TO_DKK * 100);

/**
 * Det, vi selv får af en betaling i øre: uden moms og Stripes gebyr. Gebyret
 * regnes pr. betaling, og en betaling på 0 kr. har intet gebyr.
 */
export function netOfPayment(gross: number): number {
  if (gross <= 0) return 0;
  const fee = gross * STRIPE_FEE.percent + STRIPE_FEE.fixed;
  return Math.round(gross / (1 + VAT_RATE) - fee);
}

/** Bogens trin, som AI-forbruget fordeles på. */
export const COST_STAGES = [
  'interview',
  'transcription',
  'facts',
  'writing',
  'review',
  'audio',
  'other',
] as const;
export const CostStageSchema = z.enum(COST_STAGES);
export type CostStage = z.infer<typeof CostStageSchema>;

// ai_usage.step pr. trin. Hvert trin, der skrives i ai_usage, står her
// (AiStep). Et ukendt trin fra en gammel række tæller som 'other'.
const STAGE_OF_STEP = {
  follow_up_questions: 'interview',
  follow_up_check: 'interview',
  memory_overview: 'interview',
  gap_check: 'interview',
  gap_questions: 'interview',
  answer_check: 'interview',
  transcription: 'transcription',
  dictation: 'transcription',
  chapter_request_transcription: 'transcription',
  story_bible: 'facts',
  fact_check: 'facts',
  fact_doubt: 'facts',
  outline: 'writing',
  book_brief: 'writing',
  chapter: 'writing',
  chapter_request_route: 'writing',
  chapter_request_rewrite: 'writing',
  claims: 'review',
  judge: 'review',
  revise: 'review',
  book_read: 'review',
  book_audio: 'audio',
  preview_teaser: 'audio',
  // Marketing: kald uden bog.
  social_drafts: 'other',
  social_concepts: 'other',
  social_concept_pick: 'other',
  social_draft: 'other',
  social_draft_check: 'other',
  comment_replies: 'other',
  photo_describe: 'other',
  photo_authenticity: 'other',
} as const satisfies Record<string, CostStage>;

/** Et trin i ai_usage.step. */
export type AiStep = keyof typeof STAGE_OF_STEP;

export const costStage = (step: string): CostStage =>
  (STAGE_OF_STEP as Record<string, CostStage>)[step] ?? 'other';

/** En fast udgift pr. måned, fx serveren eller et abonnement. */
export const FixedCostSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  // Øre pr. måned.
  amount: z.number().int(),
});
export type FixedCost = z.infer<typeof FixedCostSchema>;

/** Højst så mange tegn i en fast omkostnings navn. */
export const FIXED_COST_NAME_MAX = 100;

export const SaveFixedCostSchema = z.object({
  name: z.string().trim().min(1).max(FIXED_COST_NAME_MAX),
  amount: z.number().int().min(0),
});
export type SaveFixedCost = z.infer<typeof SaveFixedCostSchema>;

/** Datoen (dansk), omkostningerne tæller fra. null tæller alt med. */
export const SetCostsFromSchema = z.object({ countsFrom: z.iso.date().nullable() });
export type SetCostsFrom = z.infer<typeof SetCostsFromSchema>;

const BookMarginSchema = z.object({
  bookId: z.uuid(),
  userId: z.uuid(),
  template: z.string(),
  paidAt: z.iso.datetime({ offset: true }),
  // Det, kunden betalte i øre: Stripe plus kredit fra et købt gavekort.
  paid: z.number().int(),
  // Uden moms, Stripes gebyr og butikkens andel.
  net: z.number().int(),
  // AI-forbruget i øre.
  cost: z.number().int(),
  margin: z.number().int(),
});
export type BookMargin = z.infer<typeof BookMarginSchema>;

/**
 * Omkostningerne i admin (GET /admin/costs). Kun betalte bøger i DKK har et
 * dækningsbidrag. Bøger, der er slettet helt, er væk med deres ai_usage. Med
 * en startdato tæller kun AI-kald og bøger betalt fra den dag.
 *
 * - `perBook`: snit pr. betalt bog i øre, i alt og pr. trin.
 * - `budget`: tekstens forbrug mod loftet på $15 og lydens mod sit eget loft.
 * - `months`: de seneste måneder, fra startdatoens måned. Bøger efter betalingsmåned; spild og kald
 *   uden bog efter kaldets måned. `result` er dækningsbidraget minus spild,
 *   kald uden bog og de faste udgifter.
 * - `losses`: betalte bøger med underskud, største først.
 */
export const AdminCostReportSchema = z.object({
  rate: z.number(),
  // Forbrug og køb før datoen tæller ikke med (test før lanceringen).
  countsFrom: z.iso.date().nullable(),
  perBook: z.object({
    books: z.number().int(),
    paid: z.number().int(),
    net: z.number().int(),
    cost: z.number().int(),
    margin: z.number().int(),
    stages: z.array(z.object({ stage: CostStageSchema, cost: z.number().int() })),
  }),
  budget: z.object({
    textLimitUsd: z.number(),
    // Bøger med tekst for mindst 80 % af loftet, og det højeste forbrug i USD.
    textNearLimit: z.number().int(),
    textMaxUsd: z.number(),
    // Bøger med lyd, og det højeste forbrug i forhold til lydens loft (1 = loftet).
    audioBooks: z.number().int(),
    audioMaxShare: z.number(),
  }),
  fixed: z.array(FixedCostSchema),
  months: z.array(
    z.object({
      month: z.string(),
      books: z.number().int(),
      net: z.number().int(),
      cost: z.number().int(),
      margin: z.number().int(),
      losses: z.number().int(),
      waste: z.number().int(),
      noBook: z.number().int(),
      result: z.number().int(),
    }),
  ),
  losses: z.array(BookMarginSchema),
});
export type AdminCostReport = z.infer<typeof AdminCostReportSchema>;

/** Antal måneder i rapporten. */
export const COST_REPORT_MONTHS = 6;

/**
 * Loftet over AI-kald pr. bog i USD (docs/BOOK_PIPELINE.md). En 20-siders bog
 * koster ca. $4 i tekst, så loftet rammes kun, når noget gentager sig. Lyden
 * har sit eget loft (audioBudget).
 */
export const AI_BUDGET_PER_BOOK_USD = 15;
