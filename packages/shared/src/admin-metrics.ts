import { z } from 'zod';
import { BookStageSchema } from './flow';

/** Antal i en uge (mandag, dansk tid) med ugens ISO-nummer. */
export const WeeklyCountSchema = z.object({
  weekStart: z.iso.date(),
  week: z.number().int(),
  count: z.number().int(),
});
export type WeeklyCount = z.infer<typeof WeeklyCountSchema>;

/** Seneste 30 dage og de 30 dage før, til at vise udviklingen. */
const PeriodCountSchema = z.object({
  total: z.number().int(),
  previous: z.number().int(),
});

/**
 * Tallene på admins overblik. Besøgende på landingen kommer fra PostHog og er
 * null, hvis PostHog ikke svarede. Resten er fra databasen: signups er nye
 * profiler, og betalende kunder er dem, der har betalt for en bog eller et
 * gavekort i perioden; et gavekort købt uden konto tæller som én kunde.
 */
export const AdminMetricsSchema = z.object({
  visitors: PeriodCountSchema.nullable(),
  signups: PeriodCountSchema.extend({ weekly: z.array(WeeklyCountSchema) }),
  paying: PeriodCountSchema,
});
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;

/** Antal uger i graferne pr. uge. */
export const ADMIN_METRICS_WEEKS = 12;

/**
 * Tallene på admins analytics, fra databasen. Alle brugere tæller med, også
 * dem uden samtykke 3. Slettede bøger er ikke med.
 *
 * - `books`: startede bøger. `paidBooks`: bøger betalt i perioden, også med en gave.
 * - `revenue`: betalte bøger og gavekort i øre (DKK).
 * - `purchases`: køb pr. uge, bøger og gavekort.
 * - `stages`: bogens trin for alle bøger. `current` står på trinnet nu,
 *   `reached` er nået mindst så langt. Fortæl frits minder tæller som interviewet.
 * - `templates`: startede og betalte bøger pr. bogtype.
 * - `purchase`: betalte bøger købt selv eller lavet med en gave.
 * - `gifts`: betalte gavekort, og hvor mange der er åbnet, indløst og brugt til en bog.
 * - `daysToPurchase`: median dage fra start til eget køb, eller null uden køb.
 */
export const AdminAnalyticsSchema = z.object({
  books: PeriodCountSchema.extend({ weekly: z.array(WeeklyCountSchema) }),
  paidBooks: PeriodCountSchema,
  revenue: PeriodCountSchema,
  giftCards: PeriodCountSchema,
  purchases: z.array(WeeklyCountSchema),
  stages: z.array(
    z.object({
      stage: BookStageSchema.exclude(['memories']),
      current: z.number().int(),
      reached: z.number().int(),
    }),
  ),
  templates: z.array(z.object({ template: z.string(), started: z.number().int(), paid: z.number().int() })),
  purchase: z.object({ own: z.number().int(), gift: z.number().int() }),
  gifts: z.object({
    paid: z.number().int(),
    opened: z.number().int(),
    redeemed: z.number().int(),
    used: z.number().int(),
  }),
  daysToPurchase: z.number().nullable(),
});
export type AdminAnalytics = z.infer<typeof AdminAnalyticsSchema>;
