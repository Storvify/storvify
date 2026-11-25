import { z } from 'zod';
import { LocaleSchema } from './locale';

/** Tekststørrelse i appen. Hele siden zoomes, ikke kun teksten. */
export const TextSizeSchema = z.enum(['normal', 'large', 'xlarge']);
export type TextSize = z.infer<typeof TextSizeSchema>;

/** Lys eller mørk visning. `system` følger enhedens indstilling. */
export const ThemeSchema = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof ThemeSchema>;

export const ProfileSchema = z.object({
  id: z.uuid(),
  locale: LocaleSchema,
  name: z.string().nullable(),
  birthDate: z.iso.date().nullable(),
  termsAccepted: z.boolean(),
  // Default, så en ny app kan læse svaret fra en api, der ikke har feltet endnu.
  analyticsConsent: z.boolean().default(false),
  textSize: TextSizeSchema,
  highContrast: z.boolean(),
  // Default, så en ny app kan læse svaret fra en api, der ikke har feltet endnu.
  theme: ThemeSchema.default('system'),
});
export type Profile = z.infer<typeof ProfileSchema>;

/** Yngste alder for at bruge Storvify. */
export const MIN_AGE = 13;

/** Den seneste fødselsdag, der giver mindst MIN_AGE år i dag (ISO-dato). */
export function latestBirthDate(today = new Date()): string {
  return new Date(
    Date.UTC(today.getUTCFullYear() - MIN_AGE, today.getUTCMonth(), today.getUTCDate()),
  )
    .toISOString()
    .slice(0, 10);
}

/**
 * Livsfasen afgør, hvilke ledende spørgsmål interviewet viser, så en 35-årig
 * ikke bliver spurgt om sine børnebørn (docs/BOOK_PIPELINE.md).
 */
export const LifeStageSchema = z.enum(['young', 'middle', 'senior']);
export type LifeStage = z.infer<typeof LifeStageSchema>;

/** Under 30 år er `young`, 30-64 er `middle`, og fra 65 er `senior`. */
export function lifeStage(birthDate: string, today = new Date()): LifeStage {
  const now = today.toISOString().slice(0, 10);
  const age =
    Number(now.slice(0, 4)) -
    Number(birthDate.slice(0, 4)) -
    (now.slice(5) < birthDate.slice(5) ? 1 : 0);
  if (age < 30) return 'young';
  return age < 65 ? 'middle' : 'senior';
}

// Brugeren skal være mindst MIN_AGE år, og fødselsdagen kan ikke ligge
// urealistisk langt tilbage. Vilkår og privatliv skal accepteres med et flueben;
// tidspunktet sættes af api. Analyse-samtykket er valgfrit og står som nej,
// hvis det mangler.
export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  birthDate: z.iso.date().refine((d) => d >= '1900-01-01' && d <= latestBirthDate()),
  acceptTerms: z.literal(true),
  analyticsConsent: z.boolean().optional(),
});
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;

/** Sproget styrer appen, når brugeren er logget ind (profiles.locale). */
export const UpdateLocaleSchema = z.object({ locale: LocaleSchema });
export type UpdateLocale = z.infer<typeof UpdateLocaleSchema>;

/**
 * Versionen af teksten til analyse-samtykket (docs/DOMAIN.md, "Samtykke").
 * Ret den, når teksten i velkomsten eller indstillinger ændres.
 */
export const ANALYTICS_CONSENT_VERSION = '2026-11-19';

/** Analyse-samtykket fra indstillinger: ja eller nej. */
export const UpdateAnalyticsConsentSchema = z.object({ consent: z.boolean() });
export type UpdateAnalyticsConsent = z.infer<typeof UpdateAnalyticsConsentSchema>;

/** Visning fra indstillinger. Hvert felt kan gemmes for sig. */
export const UpdateDisplaySchema = z
  .object({ textSize: TextSizeSchema, highContrast: z.boolean(), theme: ThemeSchema })
  .partial()
  .refine((input) => Object.keys(input).length > 0);
export type UpdateDisplay = z.infer<typeof UpdateDisplaySchema>;

/** Navn, fødselsdag og accept af vilkår, før brugeren kommer videre i appen. */
export function isProfileComplete(profile: Profile): boolean {
  return profile.name !== null && profile.birthDate !== null && profile.termsAccepted;
}
