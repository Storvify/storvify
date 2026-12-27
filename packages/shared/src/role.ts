import { z } from 'zod';

/**
 * Roller til os selv, ikke til kunder. De står i Supabase-brugerens
 * app_metadata.role, som kun serveren og dashboardet kan sætte, og api'en
 * kræver en af dem for /admin. `superadmin` kan alt, hvad `admin` kan, og
 * godkender desuden refusioner (docs/DOMAIN.md, "Refusion") og tildeler kredit
 * direkte (docs/DOMAIN.md, "Kredit").
 */
export const StaffRoleSchema = z.enum(['superadmin', 'admin', 'developer']);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

/** Kun en superadmin kan godkende og afvise refusioner. */
export const canApproveRefunds = (role: unknown): boolean => role === 'superadmin';

/** Kun en superadmin kan tildele kredit direkte på en konto. */
export const canGrantCredit = (role: unknown): boolean => role === 'superadmin';

/** Kun en superadmin kan lukke en konto efter et dødsfald (docs/DOMAIN.md, "Giv bogen videre"). */
export const canReportDeath = (role: unknown): boolean => role === 'superadmin';

/** Kun en superadmin kan slette en overdraget bog for fortælleren (docs/DOMAIN.md, "Giv bogen videre"). */
export const canDeleteForNarrator = (role: unknown): boolean => role === 'superadmin';
