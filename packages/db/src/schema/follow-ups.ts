import {
  FollowUpKindSchema,
  FollowUpStatusSchema,
  type FollowUpKind,
  type FollowUpStatus,
} from '@storvify/shared';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf } from './columns';

/**
 * Opfølgende spørgsmål til et emne i interviewet (docs/BOOK_PIPELINE.md,
 * "Svarene"): AI'en skriver dem ud fra det, der er fortalt, og et svar kan
 * pege på det spørgsmål, det er givet til (interview_messages.follow_up_id).
 * Nye spørgsmål afløser de åbne; besvarede bliver stående. Spørgsmålene bygger
 * på svarene, så RLS er slået til uden policies: kun api og worker læser og
 * skriver.
 */
export const topicFollowUps = pgTable(
  'topic_follow_ups',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    // Emnet i bogens skabelon.
    topicKey: text().notNull(),
    kind: text().$type<FollowUpKind>().notNull(),
    // Spørgsmålet på bogens sprog.
    text: text().notNull(),
    status: text().$type<FollowUpStatus>().notNull().default('open'),
    // Prompten, spørgsmålet blev lavet med (docs/DOMAIN.md: prompts versioneres).
    promptVersion: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('topic_follow_ups_book_topic_idx').on(t.bookId, t.topicKey),
    check('topic_follow_ups_kind_check', oneOf('kind', FollowUpKindSchema.options)),
    check('topic_follow_ups_status_check', oneOf('status', FollowUpStatusSchema.options)),
  ],
).enableRLS();
