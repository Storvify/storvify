import { LifeStageSchema, type LifeStage } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';
import { topicFollowUps } from './follow-ups';
import { questions } from './questions';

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
    // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
    // hovedspørgsmål og for minder.
    followUpId: uuid().references(() => topicFollowUps.id, { onDelete: 'set null' }),
    // Det af emnets hovedspørgsmål, svaret er givet til (0 er det første).
    // Null for svar på et opfølgende spørgsmål og for minder, og for svar fra
    // før emnerne fik tre hovedspørgsmål; de hører til det første.
    questionIndex: smallint(),
    // Reservespørgsmålet fra banken, svaret er givet til i stedet for
    // hovedspørgsmålet questionIndex. Null for alle andre svar.
    reserveQuestionId: uuid().references(() => questions.id, { onDelete: 'set null' }),
    content: text(),
    audioPath: text(),
    audioDurationMs: integer(),
    audioDeletedAt: timestamp({ withTimezone: true }),
    // Sidst brugeren rettede teksten i Dine svar. Null, hvis den ikke er rettet.
    editedAt: timestamp({ withTimezone: true }),
    // Sat, da bogen skulle gøres klar, og vi ikke kunne læse svaret som en
    // fortælling (docs/BOOK_PIPELINE.md, "Volapyk-tjek"). Nulstilles, når
    // svaret rettes, og når bogen gøres klar igen.
    unclearAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('interview_messages_session_id_idx').on(t.sessionId),
    index('interview_messages_audio_path_idx').on(t.audioPath),
    index('interview_messages_follow_up_id_idx').on(t.followUpId),
    check(
      'interview_messages_content_or_audio_check',
      sql`${t.content} is not null or ${t.audioPath} is not null`,
    ),
  ],
).enableRLS();

/**
 * Den formulering af en ledetråd, bogen fik, når flere passer til brugerens
 * livsfase (docs/BOOK_PIPELINE.md). Valget står fast, så brugeren ser samme
 * spørgsmål hver gang, og sammen med svarenes længde viser det, hvilke
 * formuleringer der får folk til at fortælle mest. slot er pladsen under
 * emnet i skabelonen: 0 er det første hovedspørgsmål og 1 og frem
 * ledetrådene. Det andet og tredje hovedspørgsmål har -1 og -2
 * (promptSlot i shared), så nøglen ikke skulle ændres, da emnerne fik tre
 * hovedspørgsmål. Kun api'en læser og skriver.
 */
export const bookPromptChoices = pgTable(
  'book_prompt_choices',
  {
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    topicKey: text().notNull(),
    slot: integer().notNull(),
    optionKey: text().notNull(),
    lifeStage: text().$type<LifeStage>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.bookId, t.topicKey, t.slot] }),
    check('book_prompt_choices_life_stage_check', oneOf('life_stage', LifeStageSchema.options)),
  ],
).enableRLS();
