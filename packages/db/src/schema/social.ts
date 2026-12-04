import {
  PostMediaTypeSchema,
  PostPlatformSchema,
  PostStatusSchema,
  type PostMediaType,
  type PostPlatform,
  type PostStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Samtykke til, at en bog, eller navnet på den, bogen handler om, må bruges i
 * vores opslag og annoncer. Er det et barn, er det forælderens samtykke.
 * Registreres af en af os ud fra et skriftligt ja. Kun api og worker læser og
 * skriver, så RLS er slået til uden policies. Følger bogen (cascade).
 */
export const marketingConsents = pgTable(
  'marketing_consents',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    // Navnet på den, der gav samtykket, fx forælderen.
    givenBy: text().notNull(),
    givenAt: timestamp({ withTimezone: true }).notNull(),
    // Sat, når samtykket trækkes tilbage. Opslag med bogen udgives så ikke.
    revokedAt: timestamp({ withTimezone: true }),
    // Den af os, der registrerede det.
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('marketing_consents_book_id_idx').on(t.bookId)],
).enableRLS();

/**
 * Vores egne opslag på Facebook og Instagram. Workeren udgiver dem med status
 * `approved`, når `scheduled_at` er nået. Kun api og worker læser og skriver,
 * så RLS er slået til uden policies.
 */
export const posts = pgTable(
  'posts',
  {
    id: uuid().primaryKey().defaultRandom(),
    status: text().$type<PostStatus>().notNull().default('draft'),
    scheduledAt: timestamp({ withTimezone: true }).notNull(),
    platforms: text().array().$type<PostPlatform[]>().notNull(),
    caption: text().notNull(),
    // Offentlig URL i bucket'en social-media. Meta henter filen derfra.
    mediaUrl: text().notNull(),
    mediaType: text().$type<PostMediaType>().notNull(),
    // Bogen, opslaget bruger. Så skal bogen have et aktivt samtykke i
    // marketing_consents, før opslaget udgives. Cascade: slettes bogen, må
    // opslaget ikke længere udgives.
    bookId: uuid().references(() => books.id, { onDelete: 'cascade' }),
    // Et id pr. platform, så et nyt forsøg springer den over, der lykkedes.
    igMediaId: text(),
    fbPostId: text(),
    attempts: integer().notNull().default(0),
    lastError: text(),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('posts_status_check', oneOf('status', PostStatusSchema.options)),
    check('posts_media_type_check', oneOf('media_type', PostMediaTypeSchema.options)),
    check(
      'posts_platforms_check',
      sql.raw(
        `cardinality(platforms) > 0 and platforms <@ array[${PostPlatformSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`,
      ),
    ),
    // Publisheren leder efter godkendte opslag, hvis tid er nået.
    index('posts_status_scheduled_at_idx').on(t.status, t.scheduledAt),
  ],
).enableRLS();
