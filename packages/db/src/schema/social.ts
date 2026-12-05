import {
  ConsentScopeSchema,
  ContentIdeaKindSchema,
  ContentIdeaStatusSchema,
  PostMediaTypeSchema,
  PostPlatformSchema,
  PostProfileSchema,
  PostStatusSchema,
  type ConsentScope,
  type ContentIdeaKind,
  type ContentIdeaStatus,
  type PostMediaType,
  type PostPlatform,
  type PostProfile,
  type PostStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, date, index, integer, pgTable, text, timestamp, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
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
    // Det, der er sagt ja til (ConsentScopeSchema). Samtykker fra før dækkede
    // bog, navn og annoncer, så det er standarden for dem.
    scopes: text()
      .array()
      .$type<ConsentScope[]>()
      .notNull()
      .default(sql`'{book,name,ads}'::text[]`),
    // Den af os, der registrerede det.
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('marketing_consents_book_id_idx').on(t.bookId),
    check(
      'marketing_consents_scopes_check',
      sql.raw(
        `cardinality(scopes) > 0 and scopes <@ array[${ConsentScopeSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`,
      ),
    ),
  ],
).enableRLS();

/**
 * Idébanken: idéer, anmeldelser og citater, som de ugentlige AI-udkast bygger
 * på. En anmeldelse eller et citat fra en kunde kræver samtykke, før det bruges
 * med navn. Kun api og worker læser og skriver, så RLS er slået til uden
 * policies.
 */
export const contentIdeas = pgTable(
  'content_ideas',
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().$type<ContentIdeaKind>().notNull(),
    body: text().notNull(),
    // Bogen, idéen handler om. Følger bogen (cascade).
    bookId: uuid().references(() => books.id, { onDelete: 'cascade' }),
    status: text().$type<ContentIdeaStatus>().notNull().default('new'),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('content_ideas_kind_check', oneOf('kind', ContentIdeaKindSchema.options)),
    check('content_ideas_status_check', oneOf('status', ContentIdeaStatusSchema.options)),
  ],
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
    // Slides i en carousel, i rækkefølge. media_url er så den første.
    carouselUrls: text().array(),
    // Bogen, opslaget bruger. Så skal bogen have et aktivt samtykke i
    // marketing_consents, før opslaget udgives. Cascade: slettes bogen, må
    // opslaget ikke længere udgives.
    bookId: uuid().references(() => books.id, { onDelete: 'cascade' }),
    // Er den sat, får Facebook-opslaget et link til profilens landing med UTM
    // (profileLink). Selve værdien bruges ikke længere.
    linkUrl: text(),
    // Idéen fra idébanken, et AI-udkast bygger på.
    ideaId: uuid().references(() => contentIdeas.id, { onDelete: 'set null' }),
    // Kampagnen, opslaget hører til. Giver tal pr. kampagne og utm_campaign.
    // Slettes kampagnen, bliver opslaget uden kampagne.
    campaignId: uuid().references((): AnyPgColumn => socialCampaigns.id, { onDelete: 'set null' }),
    // Profilen, opslaget udgives på. Opslag fra før profilerne ligger på de
    // engelske (internationale) konti og sættes til 'en' i en migration.
    profile: text().$type<PostProfile>().notNull().default('da'),
    // De to udgaver (da og en) af samme opslag deler et id. Null: kun én udgave.
    groupId: uuid(),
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
    check('posts_profile_check', oneOf('profile', PostProfileSchema.options)),
    // Publisheren leder efter godkendte opslag, hvis tid er nået.
    index('posts_status_scheduled_at_idx').on(t.status, t.scheduledAt),
    index('posts_group_id_idx').on(t.groupId),
  ],
).enableRLS();

/**
 * Seneste tal fra Meta for et udgivet opslag, én række pr. platform. Workeren
 * henter dem hver nat i POST_METRICS_DAYS efter udgivelsen og overskriver
 * rækken. Et tal, platformen ikke giver, er null. Kun api og worker læser og
 * skriver, så RLS er slået til uden policies.
 */
export const postMetrics = pgTable(
  'post_metrics',
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    platform: text().$type<PostPlatform>().notNull(),
    // Opslagets adresse på platformen, til beskeden om ads-kandidaten.
    permalink: text(),
    reach: integer(),
    views: integer(),
    likes: integer(),
    comments: integer(),
    shares: integer(),
    saves: integer(),
    fetchedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [
    unique('post_metrics_post_platform_unique').on(t.postId, t.platform),
    check('post_metrics_platform_check', oneOf('platform', PostPlatformSchema.options)),
  ],
).enableRLS();

/**
 * Kampagner, fx julen eller mors dag: et tema i en periode, som de ugentlige
 * AI-udkast bygger på, når ugen ligger i perioden. Vores egen tekst, intet om
 * kunder. Kun api og worker læser og skriver, så RLS er slået til uden
 * policies.
 */
export const socialCampaigns = pgTable(
  'social_campaigns',
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    // Det, udkastene skal handle om, fx frister og vinkel.
    brief: text().notNull(),
    // Første og sidste dag (begge med), dansk tid.
    startsOn: date({ mode: 'string' }).notNull(),
    endsOn: date({ mode: 'string' }).notNull(),
    // Profilerne, kampagnen gælder for. Mors dag ligger fx ikke samme dag i UK.
    profiles: text()
      .array()
      .$type<PostProfile[]>()
      .notNull()
      .default(sql`'{da,en}'::text[]`),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('social_campaigns_dates_check', sql`${t.endsOn} >= ${t.startsOn}`),
    check(
      'social_campaigns_profiles_check',
      sql.raw(
        `cardinality(profiles) > 0 and profiles <@ array[${PostProfileSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`,
      ),
    ),
  ],
).enableRLS();
