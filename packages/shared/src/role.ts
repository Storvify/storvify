import { z } from 'zod';

/**
 * Roller til os selv, ikke til kunder. De står i Supabase-brugerens
 * app_metadata.role, som kun serveren og dashboardet kan sætte, og api'en
 * kræver en af dem for /admin.
 */
export const StaffRoleSchema = z.enum(['admin', 'developer']);
export type StaffRole = z.infer<typeof StaffRoleSchema>;
