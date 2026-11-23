import { Logger } from '@nestjs/common';
import { books, profiles, type Db } from '@storvify/db';
import type { Locale } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';
import da from './i18n/da.json';
import en from './i18n/en.json';
import { sendMail } from './mail';

const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

const logger = new Logger('BookMail');

const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/**
 * Bogens to mails: `written`, når bogen er skrevet og klar til at blive læst
 * igennem, og `ready`, når den er læst op og helt færdig.
 */
export type BookMail = 'written' | 'ready';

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
  const { data, error } = await supabase.auth.admin.getUserById(row.creatorId);
  const email = data.user?.email;
  if (!email) {
    // Bogen er allerede videre, så en manglende mail må ikke fejle jobbet.
    logger.error(`No email for the creator of book ${bookId}: ${error?.message ?? 'no email'}`);
    return;
  }

  const messages = MESSAGES[row.locale];
  const fill = (key: string) =>
    (messages[key] ?? '')
      .replaceAll('{title}', row.title)
      .replaceAll('{name}', row.name ?? '')
      .replaceAll('{url}', `${ENV.APP_URL}/books/${bookId}`);
  await sendMail({ to: email, from: 'noreply', subject: fill(`${mail}.subject`), text: fill(`${mail}.text`) });
}
