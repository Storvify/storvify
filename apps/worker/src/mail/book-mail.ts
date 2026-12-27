import { Logger } from '@nestjs/common';
import { books, profiles, type Db } from '@storvify/db';
import { eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { userEmail } from '../supabase/supabase';
import { bookMailContent, type BookMail } from './book-mail-content';
import { sendMail } from './mail';

export type { BookMail };

const logger = new Logger('BookMail');

/**
 * Mail til bogens skaber på brugerens sprog (docs/BOOK_PIPELINE.md, "Næste
 * skridt" 5). Linket går til bogen, som åbner på det trin, den står på.
 */
export async function sendBookMail(db: Db, bookId: string, mail: BookMail): Promise<void> {
  const [row] = await db
    .select({
      title: books.title,
      creatorId: books.creatorId,
      name: profiles.name,
      locale: profiles.locale,
    })
    .from(books)
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(eq(books.id, bookId));
  if (!row) return;
  const { email, reason } = await userEmail(row.creatorId);
  if (!email) {
    // Bogen er allerede videre, så en manglende mail må ikke fejle jobbet.
    logger.error(`No email for the creator of book ${bookId}: ${reason}`);
    return;
  }

  const content = bookMailContent(mail, {
    locale: row.locale,
    name: row.name,
    title: row.title,
    url: `${ENV.APP_URL}/books/${bookId}`,
  });
  await sendMail({ to: email, from: 'noreply', ...content });
}
