import { z } from 'zod';

/**
 * Meta Pixel og Conversions API på landingen (storvify.dk og storvify.com).
 * Kører kun hos besøgende, der har sagt ja til markedsføringscookies.
 * Valget gemmes i denne cookie ('1' eller '0') i et halvt år.
 */
export const MARKETING_CONSENT_COOKIE = 'sv_marketing';
export const MARKETING_CONSENT_DAYS = 182;

/** Hændelserne fra landingen. InitiateCheckout er det, annoncen optimerer på i starten. */
export const MetaEventNameSchema = z.enum(['PageView', 'ViewContent', 'Lead', 'InitiateCheckout']);
export type MetaEventName = z.infer<typeof MetaEventNameSchema>;

/**
 * En hændelse fra landingen til api'en, som sender den videre til Conversions
 * API. Samme eventId som pixlen i browseren, så Meta kun tæller den én gang.
 * fbp og fbc er Metas egne cookies (_fbp og _fbc), sat af pixlen efter et ja.
 */
export const MetaEventSchema = z.object({
  eventName: MetaEventNameSchema,
  eventId: z.string().min(8).max(64),
  url: z.url().max(2000),
  fbp: z.string().max(200).optional(),
  fbc: z.string().max(500).optional(),
});
export type MetaEvent = z.infer<typeof MetaEventSchema>;
