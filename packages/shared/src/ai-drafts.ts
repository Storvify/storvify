import { z } from 'zod';
import { POST_SLOTS, PostMediaTypeSchema, PostProfileSchema } from './social-posts';

// Et opslag lavet med AI fra editoren (docs/MARKETING.md). Jobbet ligger i
// social-drafts-køen ved siden af ugens udkast.
export const GENERATE_SINGLE_DRAFT = 'generate-single-draft';

/** Formatet, vi beder om. auto: AI'en vælger. Audio laves ikke herfra. */
export const AiDraftFormatSchema = z.enum(['auto', 'image', 'reel', 'carousel']);
export type AiDraftFormat = z.infer<typeof AiDraftFormatSchema>;

/** Højst så mange tegn i idéen til et AI-udkast. */
export const AI_DRAFT_IDEA_MAX = 2000;

export const RequestAiDraftSchema = z.object({
  idea: z.string().trim().min(1).max(AI_DRAFT_IDEA_MAX),
  // Idéen fra Idébanken, opslaget bygger på. Null: fritekst.
  ideaId: z.uuid().nullable().default(null),
  format: AiDraftFormatSchema.default('auto'),
});
export type RequestAiDraft = z.infer<typeof RequestAiDraftSchema>;

/** Én udgave (da eller en) af forslaget, som editoren fylder ud. */
export const AiDraftVariantSchema = z.object({
  profile: PostProfileSchema,
  caption: z.string(),
  mediaUrl: z.url(),
  mediaType: PostMediaTypeSchema,
  carouselUrls: z.array(z.url()).nullable(),
  // Grafikken med originalfotoet, når fotoet er redigeret.
  uneditedMediaUrl: z.url().nullable(),
});
export type AiDraftVariant = z.infer<typeof AiDraftVariantSchema>;

/** Workerens svar: forslaget, der endnu ikke er et opslag. */
export const AiDraftSchema = z.object({
  variants: z.array(AiDraftVariantSchema).min(1).max(2),
  photoId: z.uuid().nullable(),
  bookId: z.uuid().nullable(),
  campaignId: z.uuid().nullable(),
  ideaId: z.uuid().nullable(),
  editsRejected: z.number().int(),
  editsFailed: z.number().int(),
});
export type AiDraft = z.infer<typeof AiDraftSchema>;

export const AiDraftJobSchema = z.object({ jobId: z.string() });
export type AiDraftJob = z.infer<typeof AiDraftJobSchema>;

export const AiDraftStatusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('running') }),
  z.object({ state: z.literal('done'), draft: AiDraftSchema }),
  z.object({ state: z.literal('failed'), reason: z.string() }),
]);
export type AiDraftStatus = z.infer<typeof AiDraftStatusSchema>;

/** En dag ("YYYY-MM-DD") og et klokkeslæt ("HH:MM") i dansk tid. */
export interface LocalTime {
  day: string;
  time: string;
}

function nextDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * "Hvor passer den bedst ind": starten af det første tidsrum i POST_SLOTS fra
 * dagen from (tidligst i dag), som ikke er begyndt og ikke har et opslag.
 * taken er de planlagte opslags tidspunkter. Ser 14 dage frem.
 */
export function suggestSlot(from: string, now: LocalTime, taken: LocalTime[]): LocalTime {
  const first = from < now.day ? now.day : from;
  let day = first;
  for (let i = 0; i < 14; i++) {
    for (const slot of POST_SLOTS) {
      const passed = day === now.day && now.time >= slot.from;
      const busy = taken.some((t) => t.day === day && t.time >= slot.from && t.time <= slot.to);
      if (!passed && !busy) return { day, time: slot.from };
    }
    day = nextDay(day);
  }
  return { day: first, time: POST_SLOTS[0].from };
}
