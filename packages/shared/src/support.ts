import { z } from 'zod';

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
