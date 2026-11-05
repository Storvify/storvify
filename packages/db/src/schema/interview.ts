import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, updatedAt } from './columns';

/**
 * Ét interview pr. bog (docs/BOOK_PIPELINE.md, fase 1). Dækningskort og
 * fremdrift kommer med interview-agenten (#14). Svarene er det mest følsomme,
 * vi har, så RLS er slået til uden policies: kun api'en læser og skriver.
 */
export const interviewSessions = pgTable('interview_sessions', {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid()
    .notNull()
    .unique()
    .references(() => books.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS();

/**
 * Ét svar. Et skrevet svar har teksten i content. Et lydsvar har audio_path i
 * bucket'en `audio`, og content bliver den rå transskription, uændret. Den rå
 * lyd slettes, når den er brugt, og senest efter 7 dage (docs/DOMAIN.md);
 * audio_deleted_at viser, at filen er væk, og stien bliver stående.
 */
export const interviewMessages = pgTable(
  'interview_messages',
  {
    id: uuid().primaryKey().defaultRandom(),
    sessionId: uuid()
      .notNull()
      .references(() => interviewSessions.id, { onDelete: 'cascade' }),
    // Kapitlet i bogens skabelon, svaret hører til. Null for et minde i
    // Fortæl frit, som ikke hører til et emne.
    topicKey: text(),
    content: text(),
    audioPath: text(),
    audioDurationMs: integer(),
    audioDeletedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('interview_messages_session_id_idx').on(t.sessionId),
    index('interview_messages_audio_path_idx').on(t.audioPath),
    check(
      'interview_messages_content_or_audio_check',
      sql`${t.content} is not null or ${t.audioPath} is not null`,
    ),
  ],
).enableRLS();
