import { z } from 'zod';
import { LocaleSchema } from './locale';
import { BookStatusSchema } from './status';

export const BookSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(200),
  locale: LocaleSchema,
  status: BookStatusSchema,
  templateId: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Book = z.infer<typeof BookSchema>;

/** Brugerens forhold til en bog i `book_access`. */
export const BookRoleSchema = z.enum(['creator', 'recipient']);
export type BookRole = z.infer<typeof BookRoleSchema>;

export const CreateBookSchema = BookSchema.pick({ title: true, locale: true, templateId: true });
export type CreateBook = z.infer<typeof CreateBookSchema>;

/** Offentlig visning af en delt bog (storvify.com/b/{slug}). */
export const SharedBookSchema = z.object({
  slug: z.string(),
  title: z.string(),
  locale: LocaleSchema,
  excerpt: z.string().nullable(),
  coverUrl: z.url().nullable(),
});
export type SharedBook = z.infer<typeof SharedBookSchema>;
