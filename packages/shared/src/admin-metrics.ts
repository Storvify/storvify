import { z } from 'zod';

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
 * Tallene på admins overblik, fra databasen. Signups er nye profiler.
 * Betalende kunder er dem, der har betalt for en bog eller et gavekort i
 * perioden; et gavekort købt uden konto tæller som én kunde. Besøgende fra
 * Umami er ikke med endnu (docs/ARCHITECTURE.md).
 */
export const AdminMetricsSchema = z.object({
  signups: PeriodCountSchema.extend({ weekly: z.array(WeeklyCountSchema) }),
  paying: PeriodCountSchema,
});
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;

/** Antal uger i grafen over signups. */
export const ADMIN_METRICS_WEEKS = 12;
