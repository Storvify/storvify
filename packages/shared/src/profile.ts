import { z } from 'zod';
import { MoneySchema } from './admin-customers';
import { LocaleSchema } from './locale';
import { PERSON_NAME_MAX } from './support';

/** Tekststørrelse i appen. Hele siden zoomes, ikke kun teksten. */
export const TextSizeSchema = z.enum(['normal', 'large', 'xlarge']);
export type TextSize = z.infer<typeof TextSizeSchema>;

/** Lys eller mørk visning. `system` følger enhedens indstilling. Lys er standard. */
export const ThemeSchema = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof ThemeSchema>;

/** Brugerens tilgængelige kredit pr. valuta, i øre (docs/DOMAIN.md, "Kredit"). */
export const MyCreditSchema = z.array(MoneySchema);
export type MyCredit = z.infer<typeof MyCreditSchema>;

export const ProfileSchema = z.object({
  id: z.uuid(),
  locale: LocaleSchema,
  name: z.string().nullable(),
  birthDate: z.iso.date().nullable(),
  termsAccepted: z.boolean(),
  // Samtykke 1. Default true, så en ny app ikke sender alle til velkomsten mod
  // en api, der ikke har feltet endnu.
  storyConsent: z.boolean().default(true),
  // Default, så en ny app kan læse svaret fra en api, der ikke har feltet endnu.
  analyticsConsent: z.boolean().default(false),
  textSize: TextSizeSchema,
  highContrast: z.boolean(),
  // Default, så en ny app kan læse svaret fra en api, der ikke har feltet endnu.
  theme: ThemeSchema.default('light'),
  // Har set onboardingen i dashboardet (tema, tur og "Vil du starte din bog
  // nu?"). Default true, så en ny app ikke viser den mod en api uden feltet.
  onboarded: z.boolean().default(true),
  // Signeret URL til profilbilledet, der udløber (AVATAR_URL_SECONDS). Default,
  // så en ny app kan læse svaret fra en api, der ikke har feltet endnu.
  avatarUrl: z.string().nullable().default(null),
});
export type Profile = z.infer<typeof ProfileSchema>;

/**
 * Profilbilledet. Appen skærer det til en firkant fra midten og sender en JPEG
 * på AVATAR_SIZE × AVATAR_SIZE. Bucket'en er privat; appen får en signeret URL.
 */
export const AVATAR_BUCKET = 'avatars';
export const AVATAR_SIZE = 512;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_URL_SECONDS = 24 * 60 * 60;

/** Op til to forbogstaver af navnet, når der ikke er et profilbillede. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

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

/** Navnet, der vises overalt i appen. Det samme på velkomsten og i indstillinger. */
const NameSchema = z.string().trim().min(1).max(PERSON_NAME_MAX);

/** Nyt navn fra indstillinger. */
export const UpdateNameSchema = z.object({ name: NameSchema });
export type UpdateName = z.infer<typeof UpdateNameSchema>;

// Brugeren skal være mindst MIN_AGE år, og fødselsdagen kan ikke ligge
// urealistisk langt tilbage. Samtykke 1 (fortællingen) skal gives med sit eget
// flueben. Vilkårene accepteres ved at gemme; tidspunkterne sættes af api.
// Analyse-samtykket er valgfrit og står som nej, hvis det mangler.
// acceptTerms er det gamle flueben ved vilkårene. Det tages imod, så en app med
// en ældre bundle stadig kan gemme velkomsten, men det er ikke samtykke 1, så
// brugeren sendes til velkomsten igen, når appen er opdateret. Fjernes, når de
// gamle bundles er væk.
export const UpdateProfileSchema = z
  .object({
    name: NameSchema,
    birthDate: z.iso.date().refine((d) => d >= '1900-01-01' && d <= latestBirthDate()),
    storyConsent: z.literal(true).optional(),
    acceptTerms: z.literal(true).optional(),
    analyticsConsent: z.boolean().optional(),
  })
  .refine((input) => input.storyConsent || input.acceptTerms);
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;

/** Sproget styrer appen, når brugeren er logget ind (profiles.locale). */
export const UpdateLocaleSchema = z.object({ locale: LocaleSchema });
export type UpdateLocale = z.infer<typeof UpdateLocaleSchema>;

/**
 * Versionen af teksten til samtykke 1, fortællingen (docs/DOMAIN.md,
 * "Samtykke"). Ret den, når teksten i velkomsten ændres.
 */
export const STORY_CONSENT_VERSION = '2026-12-03-udkast';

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

/** Navn, fødselsdag, vilkår og samtykke 1, før brugeren kommer videre i appen. */
export function isProfileComplete(profile: Profile): boolean {
  return profile.name !== null && profile.birthDate !== null && profile.termsAccepted && profile.storyConsent;
}

/**
 * Fornavnet fra Google- eller Apple-login (Supabase' user_metadata). Bruges kun
 * som forslag på velkomsten i app og mobil.
 */
export function providerFirstName(metadata: { full_name?: string; name?: string }): string | null {
  return (metadata.full_name ?? metadata.name)?.trim().split(/\s+/)[0] || null;
}
