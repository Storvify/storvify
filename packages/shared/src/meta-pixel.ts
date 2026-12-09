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

/**
 * Salg pr. opslag. Kun efter et ja til markedsføringscookies: kommer den
 * besøgende fra et opslag (utm_content er opslagets id), gemmer landingen id'et
 * i denne cookie og sætter det som ?post= på links til appen. Appen sender det
 * til api'en, når kontoen er oprettet, og api'en gemmer det én gang på
 * profilen (profiles.source_post_id). Intet af det sendes til Meta.
 */
export const SOURCE_POST_COOKIE = 'sv_post';
export const SOURCE_POST_DAYS = 30;
export const SOURCE_POST_PARAM = 'post';

export const SetSourcePostSchema = z.object({ postId: z.uuid() });

/** Om værdien kan være et opslags id (fra ?post= eller utm_content). */
export function isPostId(value: string): boolean {
  return SetSourcePostSchema.shape.postId.safeParse(value).success;
}

/**
 * Appen sætter cookien under .storvify.com, når brugeren er logget ind, så
 * landingen kan vise "Gå til appen" i stedet for "Log ind". Den siger kun ja
 * eller nej, intet om hvem.
 */
export const SIGNED_IN_COOKIE = 'sv_signed_in';
export type SetSourcePost = z.infer<typeof SetSourcePostSchema>;
