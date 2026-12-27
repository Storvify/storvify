import {
  AudioTrackStatusSchema,
  SampleVoiceSchema,
  type AudioTrackStatus,
  type ChapterWord,
  type SampleVoice,
  type SampleWord,
} from '@storvify/shared';
import { check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { bookChapters } from './chapters';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Smagsprøvens teaser: begyndelsen af kapitel 1 læst op med én stemme
 * (docs/BOOK_PIPELINE.md, "Oplæsning"). Én række pr. bog og stemme. Lyden
 * ligger i den private bucket `book-audio`, og ordene med tider bruges til at
 * fremhæve teksten. Følger bogen. Uden policies: kun api og worker læser den.
 */
export const audioTracks = pgTable(
  'audio_tracks',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    voice: text().$type<SampleVoice>().notNull(),
    status: text().$type<AudioTrackStatus>().notNull().default('queued'),
    // Stien i bucket'en, når lyden er lavet.
    storagePath: text(),
    durationMs: integer().notNull().default(0),
    words: jsonb().$type<SampleWord[]>().notNull().default([]),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('audio_tracks_book_voice_unique').on(t.bookId, t.voice),
    check('audio_tracks_voice_check', oneOf('voice', SampleVoiceSchema.options)),
    check('audio_tracks_status_check', oneOf('status', AudioTrackStatusSchema.options)),
  ],
).enableRLS();

/**
 * Hele bogens oplæsning (docs/BOOK_PIPELINE.md, "Oplæsning"): én række pr.
 * kapitel, oprettet som 'queued', når bogen er købt og har en stemme. Lyden
 * ligger i `book-audio` som `{bookId}/chapters/{chapterId}.mp3`, og ordene
 * med tider gemmes til afspilleren. En bog uden rækker er købt før
 * lydbøgerne. Uden policies: kun api og worker læser den.
 */
export const chapterAudio = pgTable(
  'chapter_audio',
  {
    id: uuid().primaryKey().defaultRandom(),
    chapterId: uuid()
      .notNull()
      .unique()
      .references(() => bookChapters.id, { onDelete: 'cascade' }),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    voice: text().$type<SampleVoice>().notNull(),
    status: text().$type<AudioTrackStatus>().notNull().default('queued'),
    storagePath: text(),
    durationMs: integer().notNull().default(0),
    words: jsonb().$type<ChapterWord[]>().notNull().default([]),
    error: text(),
    // Afsnit, ElevenLabs har afvist, og som venter på brugeren. Rækken er 'failed'
    // imens, og storage_path er kapitlet læst op uden dem.
    blockedParagraphIds: jsonb().$type<string[]>().notNull().default([]),
    // Hvor mange gange kapitlet er blevet afvist. Anden gang hjælper support.
    blockCount: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('chapter_audio_book_id_idx').on(t.bookId),
    check('chapter_audio_voice_check', oneOf('voice', SampleVoiceSchema.options)),
    check('chapter_audio_status_check', oneOf('status', AudioTrackStatusSchema.options)),
  ],
).enableRLS();
