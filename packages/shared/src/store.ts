import { z } from 'zod';

/** Butikken, appen er hentet fra. Et salg i appen skal meldes til den. */
export const StoreSchema = z.enum(['apple', 'google']);
export type Store = z.infer<typeof StoreSchema>;

/**
 * unused: Apple gav en kvittering, men der blev ikke købt. Det skal også meldes.
 */
export const StoreReportKindSchema = z.enum(['purchase', 'refund', 'unused']);
export type StoreReportKind = z.infer<typeof StoreReportKindSchema>;

/** manual: kan ikke sendes automatisk og skal med i den månedlige opgørelse. */
export const StoreReportStatusSchema = z.enum(['pending', 'sent', 'manual']);
export type StoreReportStatus = z.infer<typeof StoreReportStatusSchema>;

/** Købet fra mobilappen. At trykke "Betal" er afkaldet på fortrydelsesretten. */
export const AppPaymentInputSchema = z.object({
  pages: z.number().int().positive(),
  useCredit: z.boolean(),
  waiveWithdrawal: z.literal(true),
  // Null, når gavekortet dækker det hele, og under udvikling.
  store: StoreSchema.nullable(),
  storeToken: z.string().max(4000).nullable(),
});
export type AppPaymentInput = z.infer<typeof AppPaymentInputSchema>;

/** paid: kreditten betalte det hele. Ellers åbner clientSecret Stripes ark. */
export const AppPaymentSchema = z.object({
  paid: z.boolean(),
  clientSecret: z.string().nullable(),
});
export type AppPayment = z.infer<typeof AppPaymentSchema>;
