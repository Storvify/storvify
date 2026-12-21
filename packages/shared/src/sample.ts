import { z } from 'zod';
import { ReadAloudSchema } from './voice';

/**
 * Smagsprøven efter oplæsningsvalget (docs/DOMAIN.md, "Smagsprøve og
 * betaling"): brugeren hører begyndelsen af kapitel 1 læst op, kan skifte
 * stemme og køber bogen for at læse, lytte, downloade og dele den.
 */

/** own: brugerens egen stemme (kræver en stemmeprøve). De andre er Storvifys faste stemmer. */
export const SampleVoiceSchema = z.enum(['own', 'ida', 'mads']);
export type SampleVoice = z.infer<typeof SampleVoiceSchema>;

/** Storvifys faste stemmer. ElevenLabs-id'erne står i workeren. */
export const STOCK_VOICES = ['ida', 'mads'] as const satisfies readonly SampleVoice[];

/**
 * Ca. 35 sekunders oplæsning (docs/DOMAIN.md: 30-60 sekunder). Siden viser
 * den samme tekst, så oplæsningen slutter, hvor teksten slutter.
 */
export const TEASER_MAX_CHARS = 480;

/**
 * Teaserens tekst: kapitlets begyndelse, skåret ved den sidste hele sætning
 * inden for loftet. Workeren læser den op, og api'en viser begyndelsen af den
 * samme tekst, så ordenes placering i oplæsningen passer.
 */
export function teaserText(
  paragraphs: readonly { text: string }[],
  maxChars: number = TEASER_MAX_CHARS,
): string {
  const full = paragraphs
    .map((paragraph) => paragraph.text.trim())
    .filter(Boolean)
    .join('\n\n');
  if (full.length <= maxChars) return full;
  const head = full.slice(0, maxChars);
  const sentenceEnd = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  if (sentenceEnd > 0) return head.slice(0, sentenceEnd + 1);
  const space = head.lastIndexOf(' ');
  return space > 0 ? `${head.slice(0, space)} …` : head;
}

/** Et ord i teaseren: tegnene from-to i teksten og hvornår det siges (sekunder). */
export const SampleWordSchema = z.object({
  from: z.number().int().min(0),
  to: z.number().int().min(0),
  start: z.number().min(0),
  end: z.number().min(0),
});
export type SampleWord = z.infer<typeof SampleWordSchema>;

export const AudioTrackStatusSchema = z.enum(['queued', 'ready', 'failed']);
export type AudioTrackStatus = z.infer<typeof AudioTrackStatusSchema>;

export const SampleTrackSchema = z.object({
  voice: SampleVoiceSchema,
  status: AudioTrackStatusSchema,
  // Signeret URL til lyden, når den er klar.
  url: z.string().nullable(),
  durationMs: z.number().int().min(0),
  words: z.array(SampleWordSchema),
});
export type SampleTrack = z.infer<typeof SampleTrackSchema>;

/** Prisen på en bog fra Stripe i mindste enhed (øre). Null, hvis den ikke kunne hentes. */
export const BookPriceSchema = z.object({ amount: z.number().int(), currency: z.string() }).nullable();
export type BookPrice = z.infer<typeof BookPriceSchema>;

/** Prisen fra Stripe som tekst, fx "499 kr.". Hele kroner uden decimaler. */
export function formatPrice(price: NonNullable<BookPrice>, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: price.currency.toUpperCase(),
    maximumFractionDigits: price.amount % 100 === 0 ? 0 : 2,
  }).format(price.amount / 100);
}

export const BookSampleSchema = z.object({
  chapterTitle: z.string(),
  text: z.string(),
  // Udgået: valget står nu på bogens trin (klar = betalt og valgt). Sendes
  // stadig, fordi ældre apps kræver feltet. Null bliver 'text'.
  readAloud: ReadAloudSchema,
  // Stemmerne, der kan laves lyd med. Egen stemme kun med en stemmeprøve.
  voices: z.array(SampleVoiceSchema),
  // Lydene, der er bestilt. En stemme uden spor er ikke lavet endnu.
  tracks: z.array(SampleTrackSchema),
  // Hele prisen for bogen: grundprisen plus det, bogens længde koster ekstra.
  price: BookPriceSchema,
  // Grundprisen (10 sider), som betalingssiden regner hver længde ud fra
  // (pagesPrice). Default, så en ny app tåler en ældre api.
  basePrice: BookPriceSchema.default(null),
  // Bogens sidetal efter bogtypen: det, kunden køber. Default som ovenfor.
  pages: z.number().int().min(0).default(0),
  // Den længde, materialet kan bære (recommendedPages). Brugeren vælger ved
  // købet mellem pages og den i trin på 5 sider. Default som ovenfor.
  recommendedPages: z.number().int().min(0).default(0),
  // Brugerens kredit i øre i prisens valuta, som trækkes fra ved købet
  // (docs/DOMAIN.md, "Kredit"). Default som ovenfor.
  credit: z.number().int().min(0).default(0),
  paid: z.boolean(),
  // Stripe har gennemført betalingen, men webhooken har ikke markeret bogen
  // betalt endnu. Siden venter så i stedet for at vise købet igen. Default
  // som ovenfor.
  paymentPending: z.boolean().default(false),
});
export type BookSample = z.infer<typeof BookSampleSchema>;

/**
 * Svaret på et køb: Stripe Checkouts side, som brugeren sendes til, eller
 * smagsprøven, når kreditten betalte det hele.
 */
export const CheckoutSchema = z.object({
  url: z.string(),
  // Til betalingen i appen (Payment Element): Checkout-sessionens hemmelighed.
  // Null, når kreditten betalte det hele, eller betalingen sker på Stripes side.
  clientSecret: z.string().nullable().default(null),
});

/**
 * Købet: den valgte længde. Uden den købes bogtypens (ældre apps). Med
 * embedded betales i appen (Payment Element) i stedet for på Stripes side.
 */
export const CheckoutInputSchema = z.object({
  pages: z.number().int().positive().optional(),
  embedded: z.boolean().optional(),
  // Fjerner brugeren fluebenet ved gavekortet, betales hele prisen, og
  // kreditten gemmes (docs/DOMAIN.md, "Kredit").
  useCredit: z.boolean().optional(),
  // Fluebenet over betalingsknappen: brugeren beder os gå i gang med det
  // samme og ved, at fortrydelsesretten så bortfalder. Gemmes på ordren.
  waiveWithdrawal: z.boolean().optional(),
});
export type CheckoutInput = z.infer<typeof CheckoutInputSchema>;
export type Checkout = z.infer<typeof CheckoutSchema>;

/** Privat bucket til bøgernes lyd: `{bogId}/{spor-id}.mp3`. */
export const BOOK_AUDIO_BUCKET = 'book-audio';
