import { danishDay, TIME_ZONE } from './time';
import { z } from 'zod';
import type { GiftIssueReason } from './admin-customers';
import { LocaleSchema } from './locale';
import { BASE_PAGES, bookPages, GIFT_EXTRA_PAGES } from './pricing';
import { BookPriceSchema } from './sample';
import { EMAIL_MAX } from './support';

/**
 * Kort gavekode som bruges i storvify.dk/g/{code}. Koden skrives af fra et
 * kort, så små bogstaver, mellemrum og bindestreger ignoreres.
 */
export const GiftCodeSchema = z
  .string()
  .overwrite((code) => code.replace(/[\s-]/g, '').toUpperCase())
  .regex(/^[A-Z0-9]{6,12}$/, 'Ugyldig gavekode');
export type GiftCode = z.infer<typeof GiftCodeSchema>;

/** Koden, som den står på kortet: ABCD-EFGH-2345. */
export function formatGiftCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code;
}

// Nye koder: 12 tegn uden 0/O og 1/I, så de kan skrives af fra et kort. 32
// tegn giver 60 bit, og indløsningen er rate-limitet (docs/DOMAIN.md, "Gavekort").
export const GIFT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GIFT_CODE_LENGTH = 12;

// Leveringsdatoen må højst ligge et år frem.
export const GIFT_MAX_DAYS_AHEAD = 365;

// Et gavekort kan indløses i tre år fra købet.
export const GIFT_VALID_YEARS = 3;

// Et testgavekort (grunden "test") kan kun indløses i tre måneder.
export const GIFT_TEST_VALID_MONTHS = 3;

// Hilsenen står stort på kortet, så den holdes kort.
export const GIFT_MESSAGE_MAX = 80;

// Klokkeslættet (dansk tid) en gave på mail sendes, hvis køberen ikke vælger andet.
export const GIFT_DEFAULT_SEND_TIME = '08:00';

/** Klokkeslæt i dansk tid, som "HH:MM". */
export const GiftTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ugyldigt klokkeslæt');

/** Gavekortet sendes på mail til modtageren, eller køberen printer det selv. */
export const GiftDeliverySchema = z.enum(['email', 'print']);
export type GiftDelivery = z.infer<typeof GiftDeliverySchema>;

/** Hilsenen på gavekortet og hvem den er fra. Kan rettes efter købet. */
/** Længste navn på giver og modtager af et gavekort. */
export const GIFT_NAME_MAX = 80;

export const GiftGreetingSchema = z.object({
  fromName: z.string().trim().min(1).max(GIFT_NAME_MAX),
  message: z.string().trim().max(GIFT_MESSAGE_MAX).nullable(),
});
export type GiftGreeting = z.infer<typeof GiftGreetingSchema>;

/**
 * Køberens udfyldning af gavebeviset. Datoen er den dag, mailen sendes til
 * modtageren. Modtagerens mail skal kun bruges, når gaven sendes på mail.
 */
export const CreateGiftSchema = z
  .object({
    recipientName: z.string().trim().min(1).max(GIFT_NAME_MAX),
    ...GiftGreetingSchema.shape,
    // Defaults, så app-versioner fra før levering og kopi stadig kan købe.
    delivery: GiftDeliverySchema.default('email'),
    recipientEmail: z.email().max(EMAIL_MAX).trim().toLowerCase().nullable(),
    deliverOn: z.iso.date(),
    // Default, så app-versioner fra før klokkeslættet stadig kan købe.
    deliverTime: GiftTimeSchema.default(GIFT_DEFAULT_SEND_TIME),
    copyToBuyer: z.boolean().default(false),
    // Sider oven i bogen, køberen giver med (GIFT_EXTRA_PAGES). Default, så
    // app-versioner fra før valget stadig kan købe.
    extraPages: z
      .number()
      .int()
      .refine((pages) => (GIFT_EXTRA_PAGES as readonly number[]).includes(pages))
      .default(0),
  })
  .superRefine((gift, ctx) => {
    if (gift.delivery === 'email' && !gift.recipientEmail) {
      ctx.addIssue({ code: 'custom', path: ['recipientEmail'], message: 'Mangler mail' });
    }
  });
export type CreateGift = z.infer<typeof CreateGiftSchema>;

/**
 * De to gaver, køberen vælger mellem, som ekstra sider: en kort bog eller hele
 * livet (docs/DOMAIN.md, "Gavekort"). Sidetallet følger bogtypen.
 */
export const GIFT_BOOKS = { short: 0, life: bookPages('life-story') - BASE_PAGES } as const;

/** Om gaven dækker "Hele mit liv", så modtageren ikke selv skal betale. */
export function giftCoversLife(extraPages: number): boolean {
  return extraPages >= GIFT_BOOKS.life;
}

/** Køberens ændring af, hvornår en planlagt gave sendes. */
export const UpdateGiftDeliverySchema = z.object({
  deliverOn: z.iso.date(),
  deliverTime: GiftTimeSchema,
});
export type UpdateGiftDelivery = z.infer<typeof UpdateGiftDeliverySchema>;

/**
 * Hvor langt et betalt gavebevis er nået: venter på datoen, sendt (eller klar
 * til print), indløst, udløbet eller annulleret af os i admin.
 */
export const GiftStatusSchema = z.enum(['scheduled', 'sent', 'redeemed', 'expired', 'cancelled']);
export type GiftStatus = z.infer<typeof GiftStatusSchema>;

/** Et betalt gavebevis, som køberen ser det under Gaver. */
export const GiftSchema = z.object({
  id: z.uuid(),
  code: GiftCodeSchema,
  recipientName: z.string(),
  recipientEmail: z.string().nullable(),
  fromName: z.string(),
  message: z.string().nullable(),
  delivery: GiftDeliverySchema,
  copyToBuyer: z.boolean(),
  // Default, så en ny app tåler en ældre api.
  extraPages: z.number().int().default(0),
  deliverOn: z.iso.date(),
  deliverTime: GiftTimeSchema,
  status: GiftStatusSchema,
  locale: LocaleSchema,
  expiresOn: z.iso.date(),
  paidAt: z.iso.datetime(),
  sentAt: z.iso.datetime().nullable(),
  // Første gang modtageren åbnede gaven på /gift/{code}.
  openedAt: z.iso.datetime().nullable(),
  redeemedAt: z.iso.datetime().nullable(),
});
export type Gift = z.infer<typeof GiftSchema>;

/**
 * Om gavekortet stadig er åbent: planlagt eller sendt, og hverken indløst,
 * udløbet eller annulleret. Kun et åbent gavekort kan indløses, gensendes
 * eller annulleres.
 */
export function isGiftOpen(status: GiftStatus): boolean {
  return status === 'scheduled' || status === 'sent';
}

/**
 * Om køberen stadig kan rette hilsenen og afsenderen: en mail-gave indtil den
 * er sendt, en print-gave indtil den er indløst (den printede ændrer sig ikke).
 * En udløbet eller annulleret gave kan ikke rettes. Bruges af både api og app.
 */
export function canEditGreeting(gift: Pick<Gift, 'status' | 'delivery'>): boolean {
  return gift.status === 'scheduled' || (gift.delivery === 'print' && gift.status === 'sent');
}

/**
 * Et gavekort, brugeren har fået og indløst, som modtageren ser det under
 * Gaver. `left` er kreditten, der er tilbage fra gaven (samme form som en
 * pris); null, når den er brugt, eller gaven ikke har givet kredit.
 */
export const ReceivedGiftSchema = z.object({
  code: GiftCodeSchema,
  recipientName: z.string(),
  fromName: z.string(),
  message: z.string().nullable(),
  redeemedAt: z.iso.datetime(),
  expiresOn: z.iso.date(),
  left: BookPriceSchema,
});
export type ReceivedGift = z.infer<typeof ReceivedGiftSchema>;

export const GiftsSchema = z.object({
  gifts: z.array(GiftSchema),
  // Tom, når appen er nyere end api'en.
  received: z.array(ReceivedGiftSchema).default([]),
  price: BookPriceSchema,
});
export type Gifts = z.infer<typeof GiftsSchema>;

/** Det, modtageren ser, før gaven indløses. */
export const GiftPreviewSchema = z.object({
  fromName: z.string(),
  recipientName: z.string(),
  message: z.string().nullable(),
  // Indløst af en anden konto, af den, der spørger, udløbet eller annulleret.
  redeemed: z.enum(['no', 'byYou', 'byOther', 'expired', 'cancelled']),
  expiresOn: z.iso.date(),
  // Gaven blev mailet til en anden adresse end kontoens.
  sentToOtherEmail: z.boolean(),
  // Adressen, når den er en anden end kontoens, så siden kan vise den og
  // "Skift konto" kan udfylde den. Den, der har koden, kan altså se den.
  sentTo: z.string().nullable(),
  // Om der findes en konto med den adresse: login, ellers opret konto.
  sentToHasAccount: z.boolean(),
});
export type GiftPreview = z.infer<typeof GiftPreviewSchema>;

/** Det, alle med koden kan se uden login (landingssiden fra QR-koden). */
export const PublicGiftSchema = z.object({
  recipientName: z.string(),
  fromName: z.string(),
  message: z.string().nullable(),
  state: z.enum(['open', 'redeemed', 'expired', 'cancelled']),
  expiresOn: z.iso.date(),
  // Køberens sprog; siden fra QR-koden vises på det for en modtager uden konto.
  locale: LocaleSchema,
});
export type PublicGift = z.infer<typeof PublicGiftSchema>;

/**
 * Dagens dato i Danmark (YYYY-MM-DD). Leveringsdatoen er en dansk dato, så
 * både api'en (validering) og workeren (afsendelse) tæller dage herfra.
 */
export function giftToday(now = new Date()): string {
  return danishDay(now);
}

/** Sidste dag, en gave kan sendes (dansk dato): højst et år frem fra i dag. */
export function giftLastDeliverOn(today: string): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + GIFT_MAX_DAYS_AHEAD);
  return date.toISOString().slice(0, 10);
}

/** Om leveringsdagen er gyldig: tidligst i dag og højst GIFT_MAX_DAYS_AHEAD frem (dansk dato). */
export function isGiftDeliverOnValid(deliverOn: string, today = giftToday()): boolean {
  return deliverOn >= today && deliverOn <= giftLastDeliverOn(today);
}

/**
 * Sidste dag gaven kan indløses (dansk dato): købsdagen plus tre år, eller
 * plus tre måneder for et testgavekort.
 */
export function giftExpiresOn(paidAt: Date, issueReason: GiftIssueReason | null): string {
  const [year, month, day] = giftToday(paidAt).split('-').map(Number) as [number, number, number];
  if (issueReason === 'test') {
    // Findes dagen ikke i måneden (31. november), er det månedens sidste dag, som i Postgres.
    const lastDay = new Date(Date.UTC(year, month - 1 + GIFT_TEST_VALID_MONTHS + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + GIFT_TEST_VALID_MONTHS, Math.min(day, lastDay)))
      .toISOString()
      .slice(0, 10);
  }
  // 29. februar bliver til 1. marts i et år uden skuddag.
  return new Date(Date.UTC(year + GIFT_VALID_YEARS, month - 1, day)).toISOString().slice(0, 10);
}

/** Klokken i Danmark lige nu, som "HH:MM". */
export function giftTimeNow(now = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  }).format(now);
}

/**
 * Om en gave med den dato og det klokkeslæt (dansk tid) skal sendes nu, dvs.
 * ved workerens næste runde. En dag, der er gået, venter ikke på klokkeslættet.
 */
export function giftSendsNow(deliverOn: string, deliverTime: string, now = new Date()): boolean {
  const today = giftToday(now);
  return deliverOn < today || (deliverOn === today && deliverTime <= giftTimeNow(now));
}
