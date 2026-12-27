import { z } from 'zod';
import { SentBookStageSchema } from './flow';
import { LocaleSchema } from './locale';
import { BookProgressSchema } from './progress';
import { SetupAnswersSchema, SetupStepSchema } from './setup';
import { BookStatusSchema } from './status';
import { BookTemplateIdSchema } from './template';

/**
 * Bogens korte kode til adresser (`/books/k7qm2xpa`). Uuid'en er stadig bogens
 * id overalt indenfor; koden er kun til at vise. 8 tegn fra 32, uden tegn der
 * ligner hinanden (0/o, 1/l), giver omkring 10^12 koder.
 */
export const BOOK_CODE_ALPHABET = '23456789abcdefghijkmnpqrstuvwxyz';
export const BOOK_CODE_LENGTH = 8;
export const BookCodeSchema = z
  .string()
  .regex(new RegExp(`^[${BOOK_CODE_ALPHABET}]{${BOOK_CODE_LENGTH}}$`));

/**
 * Brugerens forhold til en bog i `book_access`. Skaberen laver bogen; en
 * modtager (køberen af gaven, familien) kan kun læse og lytte.
 */
export const BookRoleSchema = z.enum(['creator', 'recipient']);
export type BookRole = z.infer<typeof BookRoleSchema>;

/**
 * Omslagets farve. Den er den samme i lyst og mørkt tema, fordi en bog er en
 * ting og ikke skifter farve med appen. Flere farver (fx til premium) tilføjes
 * her og i books_cover_color_check.
 */
export const BookCoverColorSchema = z.enum(['bordeaux', 'coral', 'cream']);
export type BookCoverColor = z.infer<typeof BookCoverColorSchema>;

/** En ny bog får den næste farve i rækken efter skaberens andre bøger. */
export function nextCoverColor(booksBefore: number): BookCoverColor {
  const colors = BookCoverColorSchema.options;
  return colors[booksBefore % colors.length]!;
}

/** Længste titel på en bog. */
export const BOOK_TITLE_MAX = 200;

export const BookSchema = z.object({
  id: z.uuid(),
  // Default for en api, der ikke sender rollen endnu.
  role: BookRoleSchema.default('creator'),
  // Bogen er givet videre til brugeren: må dele og slette, men ikke ændre. Eget
  // felt, fordi ældre apps afviser en ny rolle.
  keeper: z.boolean().default(false),
  // Navnet på ejeren, når bogen er delt med brugeren. Null for ens egen bog,
  // og når ejeren ikke har et navn.
  sharedBy: z.string().nullable().default(null),
  // Null, indtil alle bøger har fået en kode, og for en api, der ikke sender den.
  code: BookCodeSchema.nullable().default(null),
  title: z.string().min(1).max(BOOK_TITLE_MAX),
  // Default, så en ny app tåler en api, der endnu ikke sender feltet.
  coverColor: BookCoverColorSchema.default('bordeaux'),
  locale: LocaleSchema,
  status: BookStatusSchema,
  templateId: z.string(),
  // Skabelonens version, bogen blev startet med.
  templateVersion: z.number().int().min(1),
  // Sider oven i bogtypens fra en gave (+5 eller +10). Default, så en ny app
  // tåler en api, der endnu ikke sender feltet.
  extraPages: z.number().int().min(0).default(0),
  // Næste trin i opsætningen, eller null når den er færdig.
  setupStep: SetupStepSchema.nullable(),
  progress: BookProgressSchema,
  // Bogens synlige trin i rækkefølge (resolveFlow). Appen tegner rejsen herfra.
  flow: z.array(SentBookStageSchema),
  // Antal kapitler fra skabelonen og hvor mange der er færdige.
  chapters: z.object({ done: z.number().int().min(0), total: z.number().int().min(0) }),
  // Emner i skabelonen og hvor mange der har mindst ét svar. 0 af 0 i Fortæl
  // frit. Default, så en ny app tåler en api, der endnu ikke sender feltet.
  topics: z
    .object({ done: z.number().int().min(0), total: z.number().int().min(0) })
    .default({ done: 0, total: 0 }),
  // Hvornår det seneste svar eller minde blev gemt, null før det første.
  lastAnswerAt: z.iso.datetime().nullable().default(null),
  // Lydbogens samlede længde i sekunder, 0 indtil der er lyd.
  audioSeconds: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Book = z.infer<typeof BookSchema>;

/** Må dele bogen, fjerne adgang og slette den. */
export const ownsBook = (book: Pick<Book, 'role' | 'keeper'>): boolean => book.role === 'creator' || book.keeper;

// Titel og sprog sætter api'en ud fra skabelonen og brugerens profil. Bogen
// oprettes, når opsætningen er færdig, så emnerne kommer med, når bogtypen
// har et emnekatalog.
export const CreateBookSchema = z.object({
  templateId: BookTemplateIdSchema,
  topics: SetupAnswersSchema.topics.optional(),
});
export type CreateBook = z.infer<typeof CreateBookSchema>;

/** Ny titel fra brugeren. Samme grænse som bogens titel. */
export const RenameBookSchema = z.object({ title: z.string().trim().min(1).max(BOOK_TITLE_MAX) });
export type RenameBook = z.infer<typeof RenameBookSchema>;

/** Ny farve på omslaget fra bogens menu. */
export const UpdateBookCoverSchema = z.object({ coverColor: BookCoverColorSchema });
export type UpdateBookCover = z.infer<typeof UpdateBookCoverSchema>;

/** En slettet bog skjules straks og slettes helt af workeren efter så mange dage. */
export const DELETED_BOOK_PURGE_DAYS = 30;
