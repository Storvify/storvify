import { z } from 'zod';
import { LocaleSchema } from './locale';

/**
 * Feedback og henvendelser fra hjælpesiden. De gemmes hver for sig, så admin
 * kan vise dem på hver sin side (#54).
 */

/** Hvordan er det at bruge Storvify? 1 er Svært, 5 er Rigtig godt. */
export const FeedbackRatingSchema = z.number().int().min(1).max(5);

export const FeedbackTopicSchema = z.enum(['conversations', 'questions', 'book', 'audiobook', 'app', 'other']);
export type FeedbackTopic = z.infer<typeof FeedbackTopicSchema>;

export const CreateFeedbackSchema = z.object({
  rating: FeedbackRatingSchema,
  topics: z.array(FeedbackTopicSchema).max(FeedbackTopicSchema.options.length),
  message: z.string().trim().max(5000).nullable(),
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
  rating: FeedbackRatingSchema,
  topics: z.array(FeedbackTopicSchema),
  message: z.string().nullable(),
  mayContact: z.boolean(),
  locale: LocaleSchema,
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  user: z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }),
});
export type AdminFeedback = z.infer<typeof AdminFeedbackSchema>;

/** Gennemsnit og fordeling over al feedback, uanset filter. */
export const FeedbackStatsSchema = z.object({
  total: z.number().int(),
  average: z.number().nullable(),
  // Antal pr. karakter, indeks 0 er karakter 1.
  ratings: z.array(z.number().int()).length(5),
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
  rating: z.coerce.number().pipe(FeedbackRatingSchema).optional(),
  topic: FeedbackTopicSchema.optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminFeedbackFilter = z.infer<typeof AdminFeedbackFilterSchema>;

/** Henvendelsens status i admin, udledt af read_at og handled_at. */
export const ContactStatusSchema = z.enum(['new', 'read', 'handled']);
export type ContactStatus = z.infer<typeof ContactStatusSchema>;

export const AdminContactRequestSchema = z.object({
  id: z.uuid(),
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
