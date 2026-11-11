import { z } from 'zod';
import { LocaleSchema } from './locale';
import { BookPriceSchema } from './sample';

/** Kort gavekode som bruges i storvify.dk/g/{code}. */
export const GiftCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,12}$/, 'Ugyldig gavekode');
export type GiftCode = z.infer<typeof GiftCodeSchema>;

// Nye koder: 12 tegn uden 0/O og 1/I, så de kan skrives af fra et kort. 32
// tegn giver 60 bit, og indløsningen er rate-limitet (docs/DOMAIN.md, "Gavekort").
export const GIFT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GIFT_CODE_LENGTH = 12;

// Leveringsdatoen må højst ligge et år frem.
export const GIFT_MAX_DAYS_AHEAD = 365;

/** Køberens udfyldning af gavebeviset. Datoen er den dag, mailen sendes til modtageren. */
export const CreateGiftSchema = z.object({
  recipientName: z.string().trim().min(1).max(80),
  recipientEmail: z.email().trim().toLowerCase(),
  fromName: z.string().trim().min(1).max(80),
  message: z.string().trim().max(500).nullable(),
  deliverOn: z.iso.date(),
});
export type CreateGift = z.infer<typeof CreateGiftSchema>;

/** Hvor langt et betalt gavebevis er nået: venter på datoen, sendt eller indløst. */
export const GiftStatusSchema = z.enum(['scheduled', 'sent', 'redeemed']);
export type GiftStatus = z.infer<typeof GiftStatusSchema>;

/** Et betalt gavebevis, som køberen ser det under Gaver. */
export const GiftSchema = z.object({
  id: z.uuid(),
  code: GiftCodeSchema,
  recipientName: z.string(),
  recipientEmail: z.string(),
  fromName: z.string(),
  message: z.string().nullable(),
  deliverOn: z.iso.date(),
  status: GiftStatusSchema,
  locale: LocaleSchema,
});
export type Gift = z.infer<typeof GiftSchema>;

export const GiftsSchema = z.object({
  gifts: z.array(GiftSchema),
  price: BookPriceSchema,
});
export type Gifts = z.infer<typeof GiftsSchema>;

/** Det, modtageren ser, før gaven indløses. */
export const GiftPreviewSchema = z.object({
  fromName: z.string(),
  recipientName: z.string(),
  message: z.string().nullable(),
  // Indløst af en anden konto, eller af den, der spørger.
  redeemed: z.enum(['no', 'byYou', 'byOther']),
});
export type GiftPreview = z.infer<typeof GiftPreviewSchema>;

/**
 * Dagens dato i Danmark (YYYY-MM-DD). Leveringsdatoen er en dansk dato, så
 * både api'en (validering) og workeren (afsendelse) tæller dage herfra.
 */
export function giftToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Copenhagen' }).format(now);
}
