import { z } from 'zod';
import { LocaleSchema } from './locale';

export const ProfileSchema = z.object({
  id: z.uuid(),
  locale: LocaleSchema,
  name: z.string().nullable(),
  birthDate: z.iso.date().nullable(),
});
export type Profile = z.infer<typeof ProfileSchema>;

// Fødselsdagen kan ikke ligge i fremtiden eller urealistisk langt tilbage.
export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  birthDate: z.iso
    .date()
    .refine((d) => d >= '1900-01-01' && d <= new Date().toISOString().slice(0, 10)),
});
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;

/** Navn og fødselsdag skal udfyldes, før brugeren kommer videre i appen. */
export function isProfileComplete(profile: Profile): boolean {
  return profile.name !== null && profile.birthDate !== null;
}
