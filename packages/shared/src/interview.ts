import { z } from 'zod';
import { TOPIC_QUESTIONS, TopicFollowUpSchema } from './follow-ups';

/**
 * Interviewets svar (docs/BOOK_PIPELINE.md, fase 1). Lydsvar gemmes i den
 * private bucket `audio` som `{bookId}/{svarId}.{endelse}` og lever kun, til
 * de er brugt (docs/DOMAIN.md, "Rå lyd").
 */
export const AUDIO_BUCKET = 'audio';

/** Chrome og Firefox optager webm/ogg med opus, Safari mp4 med aac. */
export const AudioMimeTypeSchema = z.enum(['audio/webm', 'audio/mp4', 'audio/ogg']);
export type AudioMimeType = z.infer<typeof AudioMimeTypeSchema>;

/** Optagelsen stopper af sig selv her. Et emne kan få flere svar. */
export const MAX_ANSWER_SECONDS = 10 * 60;

// Chrome kan skubbe en timer i en skjult fane op til et minut.
const ANSWER_OVERSHOOT_SECONDS = 60;

/** Rigeligt til 10 minutter, også med Safaris aac. */
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

/** Rå lyd slettes senest så mange dage efter upload, uanset hvad. */
export const RAW_AUDIO_MAX_AGE_DAYS = 7;

// Emnet i en guidet bog. Et minde i Fortæl frit har intet emne.
const TopicKeySchema = z.string().min(1).max(50).optional();

export const SaveTextAnswerSchema = z.object({
  topicKey: TopicKeySchema,
  // Det opfølgende spørgsmål, svaret er givet til.
  followUpId: z.uuid().optional(),
  // Det af emnets hovedspørgsmål, svaret er givet til (0 er det første).
  // Udeladt: det første. Bruges ikke sammen med followUpId.
  questionIndex: z.coerce.number().int().min(0).max(TOPIC_QUESTIONS - 1).optional(),
  // Reservespørgsmålet, svaret er givet til i stedet for hovedspørgsmålet.
  // Api'en sætter questionIndex ud fra det.
  reserveQuestionId: z.uuid().optional(),
  text: z.string().trim().min(1).max(20_000),
});
export type SaveTextAnswer = z.infer<typeof SaveTextAnswerSchema>;

/** Lyden sendes som body; emnet og længden står i query'en. */
export const SaveAudioAnswerSchema = z.object({
  topicKey: TopicKeySchema,
  // Det opfølgende spørgsmål, svaret er givet til.
  followUpId: z.uuid().optional(),
  // Det af emnets hovedspørgsmål, svaret er givet til (0 er det første).
  // Udeladt: det første. Bruges ikke sammen med followUpId.
  questionIndex: z.coerce.number().int().min(0).max(TOPIC_QUESTIONS - 1).optional(),
  // Reservespørgsmålet, svaret er givet til i stedet for hovedspørgsmålet.
  // Api'en sætter questionIndex ud fra det.
  reserveQuestionId: z.uuid().optional(),
  // Optageren stopper ved loftet lidt for sent, mest når fanen ligger i
  // baggrunden og browseren drosler timerne. En lille overskridelse gemmes
  // derfor som loftet i stedet for at afvise et svar, der aldrig kan gemmes.
  durationMs: z.coerce
    .number()
    .int()
    .min(1)
    .max((MAX_ANSWER_SECONDS + ANSWER_OVERSHOOT_SECONDS) * 1000)
    .transform((ms) => Math.min(ms, MAX_ANSWER_SECONDS * 1000)),
});
export type SaveAudioAnswer = z.infer<typeof SaveAudioAnswerSchema>;

/**
 * Diktering i skriv-svaret: lyden sendes som body, længden står i query'en.
 * Api'en svarer med teksten og gemmer ikke lyden.
 */
export const DictationSchema = SaveAudioAnswerSchema.pick({ durationMs: true });
export type Dictation = z.infer<typeof DictationSchema>;

export const DictationResultSchema = z.object({ text: z.string() });
export type DictationResult = z.infer<typeof DictationResultSchema>;

/** Et svar er indtalt eller skrevet. */
export const AnswerKindSchema = z.enum(['voice', 'text']);
export type AnswerKind = z.infer<typeof AnswerKindSchema>;

export const InterviewAnswerSchema = z.object({
  id: z.uuid(),
  topicKey: z.string().nullable(),
  kind: AnswerKindSchema,
});
export type InterviewAnswer = z.infer<typeof InterviewAnswerSchema>;

/** Et svar, som brugeren ser det i gennemgangen (designet "Gennemgå dine svar"). */
export const AnswerSchema = z.object({
  id: z.uuid(),
  kind: AnswerKindSchema,
  // Teksten, eller null mens et lydsvar skrives ned.
  text: z.string().nullable(),
  // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
  // hovedspørgsmål. Default, så en ny app tåler en ældre api.
  question: z.string().nullable().default(null),
  // Det opfølgende spørgsmål, så man kan fortælle mere til det i Dine svar.
  // Null for svar på emnets hovedspørgsmål. Default, så en ny app tåler en ældre api.
  followUp: TopicFollowUpSchema.nullable().default(null),
  // Det af emnets hovedspørgsmål, svaret er givet til (0 er det første). Null
  // for et svar på et opfølgende spørgsmål. Default, så en ny app tåler en
  // ældre api; mainQuestionOf læser et svar uden.
  questionIndex: z.number().int().min(0).nullable().default(null),
  // Reservespørgsmålet, svaret er givet til i stedet for hovedspørgsmålet
  // questionIndex. Null for andre svar. Default, så en ny app tåler en ældre api.
  reserve: z.object({ id: z.uuid(), text: z.string() }).nullable().default(null),
  // Lydsvaret kunne ikke skrives ned. Brugeren kan prøve igen.
  failed: z.boolean(),
  durationMs: z.number().int().min(0).nullable(),
  createdAt: z.iso.datetime(),
  // Sidst brugeren rettede teksten. Null, hvis den ikke er rettet. Default,
  // så en ny app tåler en ældre api.
  editedAt: z.iso.datetime().nullable().default(null),
  // Vi kunne ikke læse svaret som en fortælling, da bogen skulle gøres klar
  // (unclearAnswers i facts.ts). Fortælleren skal se på det igen. Default, så
  // en ny app tåler en ældre api.
  unclear: z.boolean().default(false),
});
export type Answer = z.infer<typeof AnswerSchema>;

/** Svarene kan rettes, mens bogen er i interviewet. Derefter bygger fakta på dem. */
export function answersEditable(book: { progress: { stage: string } }): boolean {
  return book.progress.stage === 'interview';
}

export const BookAnswersSchema = z.object({
  editable: z.boolean(),
  topics: z.array(z.object({ key: z.string(), title: z.string(), answers: z.array(AnswerSchema) })),
});
export type BookAnswers = z.infer<typeof BookAnswersSchema>;

/**
 * Brugerens rettelse af et svars tekst. Samme grænse som et skrevet svar, men
 * teksten må være tom: så har brugeren slettet afsnittet, og det vises ikke mere.
 */
export const UpdateAnswerSchema = z.object({ text: z.string().trim().max(20_000) });
export type UpdateAnswer = z.infer<typeof UpdateAnswerSchema>;
