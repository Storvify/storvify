import {
  FollowUpKindSchema,
  FollowUpReportReasonSchema,
  FollowUpReportVerdictSchema,
  FollowUpStatusSchema,
  type FollowUpKind,
  type FollowUpReportReason,
  type FollowUpReportVerdict,
  type FollowUpStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, pgTable, real, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { profiles } from './profiles';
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
    // Ledetråde til "Hvis du går i stå" på bogens sprog, skrevet sammen med
    // spørgsmålet (follow-up-questions v4). Tom for ældre spørgsmål.
    prompts: text().array().notNull().default(sql`'{}'`),
    status: text().$type<FollowUpStatus>().notNull().default('open'),
    // Prompten, spørgsmålet blev lavet med (docs/DOMAIN.md: prompts versioneres).
    promptVersion: text(),
    // Jevs tjek (checkFollowUps i worker): svarene fortæller det allerede,
    // spørgsmålet går ud fra noget, der ikke er fortalt, og det er svært at
    // huske. Null for spørgsmål fra før tallene blev gemt (M9, #102).
    told: real(),
    assumes: real(),
    hard: real(),
    createdAt: createdAt(),
  },
  (t) => [
    index('topic_follow_ups_book_topic_idx').on(t.bookId, t.topicKey),
    check('topic_follow_ups_kind_check', oneOf('kind', FollowUpKindSchema.options)),
    check('topic_follow_ups_status_check', oneOf('status', FollowUpStatusSchema.options)),
  ],
).enableRLS();

/**
 * Fortællerens meldinger om et opfølgende spørgsmål, der ikke passer
 * ("Passer ikke?", M9). Spørgsmålet sættes til dismissed, og meldingen
 * bruges i admin til at se, hvad AI'en spørger forkert om. Én melding pr.
 * spørgsmål og fortæller. Noten er brugerens egne ord og følger bogen og
 * kontoen (docs/RETENTION.md). RLS er slået til uden policies: kun api'en
 * læser og skriver.
 */
export const followUpReports = pgTable(
  'follow_up_reports',
  {
    id: uuid().primaryKey().defaultRandom(),
    followUpId: uuid()
      .notNull()
      .references(() => topicFollowUps.id, { onDelete: 'cascade' }),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    reason: text().$type<FollowUpReportReason>().notNull(),
    note: text(),
    createdAt: createdAt(),
    // Admins vurdering (#103). Null, til en fra staff har set meldingen.
    verdict: text().$type<FollowUpReportVerdict>(),
    reviewedAt: timestamp({ withTimezone: true }),
    reviewedBy: uuid().references(() => profiles.id, { onDelete: 'set null' }),
  },
  (t) => [
    unique('follow_up_reports_follow_up_user_key').on(t.followUpId, t.userId),
    index('follow_up_reports_book_idx').on(t.bookId),
    check('follow_up_reports_reason_check', oneOf('reason', FollowUpReportReasonSchema.options)),
    check('follow_up_reports_verdict_check', oneOf('verdict', FollowUpReportVerdictSchema.options)),
  ],
).enableRLS();

/**
 * Jevs grænser for opfølgende spørgsmål, rettet af staff i admin (M9, #104).
 * Hver ændring er en ny række, så den seneste gælder, og rækkerne er loggen
 * med gammel og ny værdi, hvem og hvornår. Uden rækker gælder kodens
 * standard (FOLLOW_UP_DEFAULTS). Intet indhold fra brugerne. RLS er slået til
 * uden policies: kun api og worker læser og skriver.
 */
export const followUpThresholds = pgTable('follow_up_thresholds', {
  id: uuid().primaryKey().defaultRandom(),
  told: real().notNull(),
  assumes: real().notNull(),
  hard: real().notNull(),
  changedBy: uuid().references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}).enableRLS();
