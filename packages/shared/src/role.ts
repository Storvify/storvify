import { z } from 'zod';

/**
 * Roller til os selv, ikke til kunder. De står i Supabase-brugerens
 * app_metadata.role, som kun serveren og dashboardet kan sætte, og api'en
 * kræver en af dem for /admin. `superadmin` kan alt, hvad `admin` kan, og
 * godkender desuden refusioner (docs/DOMAIN.md, "Refusion").
 */
export const StaffRoleSchema = z.enum(['superadmin', 'admin', 'developer']);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

/** Kun en superadmin kan godkende og afvise refusioner. */
export const canApproveRefunds = (role: unknown): boolean => role === 'superadmin';
