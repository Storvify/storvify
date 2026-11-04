import { z } from 'zod';
import { LocaleSchema } from './locale';

export const ProfileSchema = z.object({
  id: z.uuid(),
  locale: LocaleSchema,
  name: z.string().nullable(),
  birthDate: z.iso.date().nullable(),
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

// Brugeren skal være mindst MIN_AGE år, og fødselsdagen kan ikke ligge
// urealistisk langt tilbage.
export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  birthDate: z.iso.date().refine((d) => d >= '1900-01-01' && d <= latestBirthDate()),
});
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;

/** Sproget styrer appen, når brugeren er logget ind (profiles.locale). */
export const UpdateLocaleSchema = z.object({ locale: LocaleSchema });
export type UpdateLocale = z.infer<typeof UpdateLocaleSchema>;

/** Navn og fødselsdag skal udfyldes, før brugeren kommer videre i appen. */
export function isProfileComplete(profile: Profile): boolean {
  return profile.name !== null && profile.birthDate !== null;
}
