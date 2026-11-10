import {
  AudioTrackStatusSchema,
  SampleVoiceSchema,
  type AudioTrackStatus,
  type SampleVoice,
  type SampleWord,
} from '@storvify/shared';
import { check, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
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
