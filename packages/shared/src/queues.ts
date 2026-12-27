import { z } from 'zod';
import { SampleVoiceSchema } from './sample';

/** BullMQ-køer delt mellem api (producer) og worker (consumer). */
export const QUEUES = {
  writing: 'writing',
  audio: 'audio',
  // Tale til tekst for interviewets lydsvar (docs/BOOK_PIPELINE.md, fase 1).
  transcription: 'transcription',
  // Story bible: fakta fra svarene (docs/BOOK_PIPELINE.md, fase 2).
  facts: 'facts',
  // Luk hullerne i Fortæl frit (docs/BOOK_PIPELINE.md, fase 1b).
  gaps: 'gaps',
  // Disposition: forslag til bogens opbygning (docs/BOOK_PIPELINE.md, fase 3).
  outline: 'outline',
  // Faste oprydningsjob, fx sletning af rå lyd (docs/DOMAIN.md).
  retention: 'retention',
  // Gavebeviser, der skal sendes til modtageren på den valgte dato (docs/DOMAIN.md, "Gavekort").
  gifts: 'gifts',
  // Ønsker om ændringer i et kapitel under gennemlæsningen (#17).
  chapterRequests: 'chapter-requests',
  // Stemmeprøven klippes ud af interviewets lydsvar (docs/BOOK_PIPELINE.md, "Oplæsning").
  voiceSample: 'voice-sample',
  // Opfølgende spørgsmål til et emne i interviewet (docs/BOOK_PIPELINE.md, "Svarene").
  followUps: 'follow-ups',
  // Ordrebekræftelsen, når en bog er betalt (docs/DOMAIN.md, "Smagsprøve og betaling").
  orders: 'orders',
  // Faste rapporter til os, fx antal nye brugere hver morgen.
  reports: 'reports',
  // Vores egne opslag på Facebook og Instagram, udgivet via Meta Graph API.
  social: 'social',
  // Ugentlige AI-udkast til opslag med grafik fra Remotion. Egen kø, så en
  // lang rendering ikke holder udgivelsen tilbage.
  socialDrafts: 'social-drafts',
  // Tal fra Meta for vores opslag, og ugens bedste opslag som ads-kandidat.
  socialMetrics: 'social-metrics',
  // Kommentarer på vores opslag: hentes hvert kvarter med et svarforslag fra
  // Claude, og vores svar fra admin sendes til Meta.
  socialComments: 'social-comments',
  // Salg og refusioner i mobilappen, der meldes til Apple og Google.
  storeReports: 'store-reports',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/**
 * Jobbet i gifts-køen, der sender de gaver, hvis tidspunkt er nået. Workeren
 * kører det hvert 5. minut, og api'en lægger det i køen, så snart en gave kan
 * sendes nu (betalt, udstedt, gensendt eller flyttet), så den ikke venter.
 */
export const SEND_DUE_GIFTS = 'send-due-gifts';

/**
 * Navnene på de job, api'en lægger i køen. Workeren skelner mellem nogle af
 * dem i samme kø, så et navn, der staves forskelligt de to steder, giver et
 * job, workeren stille springer over.
 */
export const JOB_NAMES = {
  // writing-køen: hele bogen (WriteBookJob).
  writeBook: 'write-book',
  // audio-køen: hele bogen læst op (BookAudioJob). Andre navne er teaseren.
  bookAudio: 'book',
  // gifts-køen: takkemail til køberen, når gaven indløses (GiftRedeemedJob).
  giftRedeemed: 'gift-redeemed',
  // orders-køen: ordrebekræftelsen (OrderPaidJob).
  orderPaid: 'order-paid',
  // transcription-køen: tale til tekst for ét lydsvar (TranscribeAnswerJob).
  transcribe: 'transcribe',
  // retention-køen: mails, når en konto er lukket (AccountClosedJob).
  accountClosed: 'account-closed',
  // retention-køen: mail til den nye ejer, når fortælleren har fået bogen slettet (HandoverDeletedJob).
  handoverDeleted: 'handover-deleted',
} as const;

export const GiftRedeemedJobSchema = z.object({
  giftId: z.uuid(),
});
export type GiftRedeemedJob = z.infer<typeof GiftRedeemedJobSchema>;

export const OrderPaidJobSchema = z.object({
  orderId: z.uuid(),
});
export type OrderPaidJob = z.infer<typeof OrderPaidJobSchema>;

/**
 * Redis-kanalen for "bogen er ændret". Beskeden er bogens id eller korte kode.
 * Api'en melder efter hver ændring gennem en bog-rute, workeren når den selv
 * ændrer noget, brugeren kan se (et lydsvar er skrevet ned). Api'en sender det
 * videre til de åbne sider over `GET /books/:id/events`, så fx procenten på
 * overblikket følger med, uanset hvor indholdet kom fra.
 */
export const BOOK_CHANGED_CHANNEL = 'book-changed';

// Hele bogen i ét job: kapitlerne skrives efter hinanden (docs/BOOK_PIPELINE.md).
export const WriteBookJobSchema = z.object({
  bookId: z.uuid(),
});
export type WriteBookJob = z.infer<typeof WriteBookJobSchema>;

// Både når dispositionen vælges (api og worker), og når resten skrives efter købet.
export const WRITE_BOOK_JOB = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true,
} as const;

// Smagsprøvens teaser med én stemme (docs/BOOK_PIPELINE.md, "Oplæsning").
export const TeaserAudioJobSchema = z.object({
  bookId: z.uuid(),
  voice: SampleVoiceSchema,
});
export type TeaserAudioJob = z.infer<typeof TeaserAudioJobSchema>;

export const TranscribeAnswerJobSchema = z.object({
  messageId: z.uuid(),
});
export type TranscribeAnswerJob = z.infer<typeof TranscribeAnswerJobSchema>;

// Svarets id som job-id, så samme svar aldrig transskriberes to gange.
export const TRANSCRIBE_JOB = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
} as const;

export const ExtractFactsJobSchema = z.object({
  bookId: z.uuid(),
});
export type ExtractFactsJob = z.infer<typeof ExtractFactsJobSchema>;

export const FindGapsJobSchema = z.object({
  bookId: z.uuid(),
});
export type FindGapsJob = z.infer<typeof FindGapsJobSchema>;

export const FollowUpJobSchema = z.object({
  bookId: z.uuid(),
  topicKey: z.string().min(1).max(50),
});
export type FollowUpJob = z.infer<typeof FollowUpJobSchema>;

// Intet fast job-id: to job til samme emne afløser bare hinandens spørgsmål.
export const FOLLOW_UP_JOB = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;

/**
 * Jobbet, når et svar rettes eller slettes: spørgsmålene bygger på svarene og
 * skal laves om. Her er der et fast job-id pr. emne og en forsinkelse, så
 * flere rettelser i træk giver ét job og ét sæt AI-kald, ikke ét pr. svar.
 * BullMQ springer et job over, når et med samme id allerede venter.
 */
export function followUpEditJob(bookId: string, topicKey: string) {
  return { ...FOLLOW_UP_JOB, jobId: `edit-${bookId}-${topicKey}`, delay: 15_000 };
}

export const DraftOutlineJobSchema = z.object({
  bookId: z.uuid(),
});
export type DraftOutlineJob = z.infer<typeof DraftOutlineJobSchema>;

export const ChapterRequestJobSchema = z.object({
  requestId: z.uuid(),
});
export type ChapterRequestJob = z.infer<typeof ChapterRequestJobSchema>;

/** Jobbets indstillinger. Ønskets id er job-id, så samme ønske aldrig køres to gange. */
export function chapterRequestJob(requestId: string) {
  return {
    jobId: requestId,
    attempts: 3,
    backoff: { type: 'exponential', delay: 30_000 },
    removeOnComplete: true,
  } as const;
}

// Ét job pr. bruger: stemmen hører til brugeren, ikke bogen. full: vent, til
// der er lyd til hele prøven (under interviewet); ellers klippes det, der er.
export const VoiceSampleJobSchema = z.object({
  userId: z.uuid(),
  full: z.boolean(),
});
export type VoiceSampleJob = z.infer<typeof VoiceSampleJobSchema>;

/** Fast id, så der højst er ét udklip pr. bruger i køen. */
export function voiceSampleJobId(userId: string): string {
  return `voice-sample-${userId}`;
}

// Fjernes både ved succes og endelig fejl, så et nyt samtykke eller svar kan
// lægge jobbet i køen igen. Findes jobbet, er udklippet i gang.
export const VOICE_SAMPLE_JOB = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;

// Hele bogen læses op i ét job med én klon (docs/BOOK_PIPELINE.md, "Oplæsning").
export const BookAudioJobSchema = z.object({
  bookId: z.uuid(),
});
export type BookAudioJob = z.infer<typeof BookAudioJobSchema>;

/** Fast id, så en bog højst læses op i ét job ad gangen. */
export function bookAudioJobId(bookId: string): string {
  return `book-audio-${bookId}`;
}

// Fjernes ved succes og endelig fejl, så oplæsningen kan startes igen.
export const BOOK_AUDIO_JOB = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;
