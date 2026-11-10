import { z } from 'zod';
import { LocaleSchema, type Locale } from './locale';

/**
 * Feedback og henvendelser fra hjælpesiden. De gemmes hver for sig, så admin
 * kan vise dem på hver sin side (#54).
 */

export const FeedbackTopicSchema = z.enum(['conversations', 'questions', 'book', 'audiobook', 'app', 'other']);
export type FeedbackTopic = z.infer<typeof FeedbackTopicSchema>;

// Mindst ét emne og en tekst er påkrævet. Karakteren (fem ansigter) er fjernet
// fra designet; ældre klienter, der stadig sender den, får den bare fjernet af zod.
export const CreateFeedbackSchema = z.object({
  topics: z.array(FeedbackTopicSchema).min(1).max(FeedbackTopicSchema.options.length),
  message: z.string().trim().min(1).max(5000),
  mayContact: z.boolean(),
});
export type CreateFeedback = z.infer<typeof CreateFeedbackSchema>;

export const ContactTopicSchema = z.enum(['book', 'audiobook', 'gift', 'payment', 'login', 'other']);
export type ContactTopic = z.infer<typeof ContactTopicSchema>;

/** Navn og email kan rettes i formularen. Vi svarer på den email, der står her. */
export const CreateContactRequestSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  topic: ContactTopicSchema,
  message: z.string().trim().min(1).max(5000),
});
export type CreateContactRequest = z.infer<typeof CreateContactRequestSchema>;

/** Højst så mange af hver slags pr. bruger i timen. */
export const SUPPORT_RATE_LIMIT_PER_HOUR = 10;

/** Admin: én feedback med den bruger, der skrev den. */
export const AdminFeedbackSchema = z.object({
  id: z.uuid(),
  topics: z.array(FeedbackTopicSchema),
  // Null kun i feedback fra før teksten blev påkrævet.
  message: z.string().nullable(),
  mayContact: z.boolean(),
  locale: LocaleSchema,
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  user: z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }),
});
export type AdminFeedback = z.infer<typeof AdminFeedbackSchema>;

/** Tal over al feedback, uanset filter. */
export const FeedbackStatsSchema = z.object({
  total: z.number().int(),
  unread: z.number().int(),
  mayContact: z.number().int(),
  topics: z.array(z.object({ topic: FeedbackTopicSchema, count: z.number().int() })),
});
export type FeedbackStats = z.infer<typeof FeedbackStatsSchema>;

export const AdminFeedbackListSchema = z.object({
  items: z.array(AdminFeedbackSchema),
  total: z.number().int(),
  stats: FeedbackStatsSchema,
});
export type AdminFeedbackList = z.infer<typeof AdminFeedbackListSchema>;

export const AdminFeedbackFilterSchema = z.object({
  topic: FeedbackTopicSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminFeedbackFilter = z.infer<typeof AdminFeedbackFilterSchema>;

/** Henvendelsens status i admin, udledt af read_at og handled_at. */
export const ContactStatusSchema = z.enum(['new', 'read', 'handled']);
export type ContactStatus = z.infer<typeof ContactStatusSchema>;

export const AdminContactRequestSchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  topic: ContactTopicSchema,
  message: z.string(),
  locale: LocaleSchema,
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  handledAt: z.iso.datetime().nullable(),
});
export type AdminContactRequest = z.infer<typeof AdminContactRequestSchema>;

export const AdminContactRequestListSchema = z.object({
  items: z.array(AdminContactRequestSchema),
  total: z.number().int(),
});
export type AdminContactRequestList = z.infer<typeof AdminContactRequestListSchema>;

export const AdminContactFilterSchema = z.object({
  status: ContactStatusSchema.optional(),
  topic: ContactTopicSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminContactFilter = z.infer<typeof AdminContactFilterSchema>;

/** Markér læst, eller besvaret og ubesvaret igen. */
export const UpdateAdminContactRequestSchema = z
  .object({ read: z.literal(true), handled: z.boolean() })
  .partial()
  .refine((input) => Object.keys(input).length > 0);
export type UpdateAdminContactRequest = z.infer<typeof UpdateAdminContactRequestSchema>;

/** Ulæste til badgen i admin-menuen. */
export const SupportUnreadSchema = z.object({ feedback: z.number().int(), contact: z.number().int() });
export type SupportUnread = z.infer<typeof SupportUnreadSchema>;

/** Antal rækker pr. side i admin. */
export const ADMIN_PAGE_SIZE = 50;

/** Det, et svar fra admin hører til: en henvendelse eller en feedback. */
export type SupportReplyTarget = 'contact' | 'feedback';

/** Et svar sendt fra admin: gemt, sendt af Brevo, eller fejlet hos Brevo. */
export const SupportReplyStatusSchema = z.enum(['sending', 'sent', 'failed']);
export type SupportReplyStatus = z.infer<typeof SupportReplyStatusSchema>;

export const SupportReplySchema = z.object({
  id: z.uuid(),
  toEmail: z.string(),
  subject: z.string(),
  body: z.string(),
  status: SupportReplyStatusSchema,
  // Navn eller mail på den af os, der sendte det. Null, hvis vedkommende er slettet.
  sentBy: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type SupportReply = z.infer<typeof SupportReplySchema>;

export const SendSupportReplySchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20000),
});
export type SendSupportReply = z.infer<typeof SendSupportReplySchema>;

/** Afsender og reply-to på vores svar. Brugerens svar lander her, indtil #58. */
export const SUPPORT_EMAIL = 'support@storvify.com';

// Emnet, editoren foreslår, på brugerens sprog. Sagsnummeret står i emnet, så
// brugeren kan henvise til det, og så svar kan findes igen (#58).
const replySubjects: Record<Locale, { contact: string; feedback: string }> = {
  da: { contact: 'Din henvendelse #{number}', feedback: 'Din feedback til Storvify' },
  en: { contact: 'Your enquiry #{number}', feedback: 'Your feedback to Storvify' },
};

export function supportReplySubject(locale: Locale, kind: 'contact' | 'feedback', number?: number): string {
  return replySubjects[locale][kind].replace('{number}', String(number ?? ''));
}
