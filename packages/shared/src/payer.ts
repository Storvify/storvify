import { z } from 'zod';
import { BookCoverColorSchema } from './book';
import { LocaleSchema } from './locale';

// En voksen, der betaler for bogen (docs/DOMAIN.md, "En voksen betaler").

/** Tokenet i linket til den voksne (/pay/{token}). */
export const PayerTokenSchema = z.string().regex(/^[a-z0-9]{24}$/);

/** Et link, ingen har åbnet, holder så længe. Så slettes det med mailen. */
export const PAYER_REQUEST_DAYS = 30;

/** Skaberen beder en voksen betale. Længden er valgt, så prisen ligger fast. */
export const AskPayerSchema = z.object({
  email: z.email().trim().toLowerCase(),
  pages: z.number().int().positive(),
});
export type AskPayer = z.infer<typeof AskPayerSchema>;

/** Skaberens egen forespørgsel, eller null, når der ikke er en. */
export const PayerRequestSchema = z.object({
  request: z
    .object({
      email: z.string(),
      pages: z.number().int(),
      sentAt: z.iso.datetime(),
      // Den voksne har sagt nej tak.
      declined: z.boolean(),
    })
    .nullable(),
});
export type PayerRequest = z.infer<typeof PayerRequestSchema>;

/** Det, den voksne ser. Aldrig bogens indhold. */
export const PayableBookSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverColor: BookCoverColorSchema,
  locale: LocaleSchema,
  fromName: z.string().nullable(),
  pages: z.number().int(),
  // Grundprisen fra Stripe. Null, når den ikke kunne hentes.
  basePrice: z.object({ amount: z.number().int(), currency: z.string() }).nullable(),
  paid: z.boolean(),
  // Stripe har pengene, men webhooken har ikke markeret bogen betalt endnu.
  paymentPending: z.boolean(),
});
export type PayableBook = z.infer<typeof PayableBookSchema>;

/** Forsiden: de bøger, der venter på, at brugeren betaler. */
export const PayableBooksSchema = z.object({
  books: z.array(PayableBookSchema.pick({ id: true, title: true, coverColor: true, fromName: true })),
});
export type PayableBooks = z.infer<typeof PayableBooksSchema>;

export const OpenPayerLinkResultSchema = z.object({ id: z.uuid() });
export type OpenPayerLinkResult = z.infer<typeof OpenPayerLinkResultSchema>;
