import { z } from 'zod';

/** Kort gavekode som bruges i storvify.dk/g/{code}. */
export const GiftCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,12}$/, 'Ugyldig gavekode');
export type GiftCode = z.infer<typeof GiftCodeSchema>;
