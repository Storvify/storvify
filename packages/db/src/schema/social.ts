import {
  BrandAssetKindSchema,
  BrandAssetStatusSchema,
  BrandBackgroundSchema,
  BrandPlacementSchema,
  ConsentScopeSchema,
  ContentIdeaKindSchema,
  ContentIdeaStatusSchema,
  PostFeedbackReasonSchema,
  PostMediaTypeSchema,
  PostCommentStatusSchema,
  PostPlatformSchema,
  PostProfileSchema,
  PostStatusSchema,
  StockPhotoSourceSchema,
  StockPhotoStatusSchema,
  type BrandAssetKind,
  type BrandAssetStatus,
  type BrandBackground,
  type BrandPlacement,
  type ConsentScope,
  type ContentIdeaKind,
  type ContentIdeaStatus,
  type PostCommentStatus,
  type PostFeedbackReason,
  type PostMediaType,
  type PostPlatform,
  type PostProfile,
  type PostStatus,
  type StockPhotoSource,
  type StockPhotoStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, date, index, integer, pgTable, text, timestamp, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { books } from './books';
import { createdAt, oneOf, subsetOf, updatedAt } from './columns';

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
      subsetOf('scopes', ConsentScopeSchema.options),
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
  () => [
    check('content_ideas_kind_check', oneOf('kind', ContentIdeaKindSchema.options)),
    check('content_ideas_status_check', oneOf('status', ContentIdeaStatusSchema.options)),
  ],
).enableRLS();

/**
 * Vores fotobibliotek: håndvalgte fotos, AI-udkastene lægger bag teksten.
 * Filen ligger i social-media under library/. Kun api og worker læser og
 * skriver, så RLS er slået til uden policies.
 */
export const stockPhotos = pgTable(
  'stock_photos',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Stien i bucket'en (library/<uuid>.jpg).
    path: text().notNull(),
    // Hvad fotoet viser og stemningen. Tom, mens Claude beskriver.
    description: text().notNull().default(''),
    // Mennesker på fotoet. Så redigerer Flux det aldrig.
    hasPeople: boolean().notNull().default(false),
    // Fotos, vi helst vil bruge. Claude vælger dem frem for andre, når de passer.
    isPremium: boolean().notNull().default(false),
    source: text().$type<StockPhotoSource>().notNull(),
    // Fotoets side hos kilden, fx på Pexels (docs/MARKETING.md: gem kilden).
    sourceUrl: text(),
    status: text().$type<StockPhotoStatus>().notNull().default('describing'),
    // Rækkefølgen i biblioteket, sat ved træk og slip. Lavest først; et nyt
    // foto får 0 og står derfor forrest.
    position: integer().notNull().default(0),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [
    check('stock_photos_source_check', oneOf('source', StockPhotoSourceSchema.options)),
    check('stock_photos_status_check', oneOf('status', StockPhotoStatusSchema.options)),
  ],
).enableRLS();

/**
 * Logoer og grafiske elementer, grafikken bruger på faste pladser. Filen
 * ligger i social-media under brand/. Kun api og worker læser og skriver, så
 * RLS er slået til uden policies.
 */
export const brandAssets = pgTable(
  'brand_assets',
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().$type<BrandAssetKind>().notNull(),
    // Stien i bucket'en (brand/<uuid>.png eller .svg).
    path: text().notNull(),
    // Skrevet af den, der uploader. Claude vælger ud fra den.
    description: text().notNull(),
    // Baggrunden, filen kan ses på: light, dark eller any.
    background: text().$type<BrandBackground>().notNull(),
    // Kun elementer: accent eller backdrop. null for et logo.
    placement: text().$type<BrandPlacement>(),
    status: text().$type<BrandAssetStatus>().notNull().default('ready'),
    // Rækkefølgen i biblioteket (pr. kind), sat ved træk og slip. Lavest
    // først; en ny fil får 0 og står derfor forrest.
    position: integer().notNull().default(0),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('brand_assets_kind_check', oneOf('kind', BrandAssetKindSchema.options)),
    check('brand_assets_background_check', oneOf('background', BrandBackgroundSchema.options)),
    check('brand_assets_placement_check', sql`${t.placement} is null or ${oneOf('placement', BrandPlacementSchema.options)}`),
    check('brand_assets_status_check', oneOf('status', BrandAssetStatusSchema.options)),
    check('brand_assets_placement_kind_check', sql`(${t.kind} = 'logo') = (${t.placement} is null)`),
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
    // Fotoet fra biblioteket, grafikken bygger på. Slettes fotoet, bliver
    // opslaget uden (grafikken er allerede renderet).
    photoId: uuid().references((): AnyPgColumn => stockPhotos.id, { onDelete: 'set null' }),
    // Grafikken med originalfotoet, når fotoet er redigeret med Flux, så
    // admin kan skifte tilbage. Null ellers.
    uneditedMediaUrl: text(),
    // Et id pr. platform, så et nyt forsøg springer den over, der lykkedes.
    igMediaId: text(),
    fbPostId: text(),
    attempts: integer().notNull().default(0),
    lastError: text(),
    publishedAt: timestamp({ withTimezone: true }),
    // Vores smag, som ugens AI-udkast lærer af: "Mere af det her", eller
    // hvorfor udkastet blev afvist (grunde og en note). Sat på begge udgaver.
    // feedback_at er sidste ændring; null: ingen smag.
    liked: boolean().notNull().default(false),
    feedbackReasons: text().array().$type<PostFeedbackReason[]>().notNull().default(sql`'{}'`),
    feedbackNote: text().notNull().default(''),
    feedbackAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('posts_status_check', oneOf('status', PostStatusSchema.options)),
    // Gerne tom (ingen grund), men kun værdier fra zod-enummet.
    check(
      'posts_feedback_reasons_check',
      sql.raw(`feedback_reasons <@ array[${PostFeedbackReasonSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`),
    ),
    check('posts_media_type_check', oneOf('media_type', PostMediaTypeSchema.options)),
    check(
      'posts_platforms_check',
      subsetOf('platforms', PostPlatformSchema.options),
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
 * Kommentarer på vores udgivne opslag fra Meta, med Claudes forslag til et
 * svar. Workeren henter nye hvert kvarter i POST_COMMENT_DAYS efter
 * udgivelsen; vi svarer eller lægger dem væk i admin, og workeren sender
 * svaret. Kommentatorens navn og tekst er personoplysninger: de slettes
 * POST_COMMENT_KEEP_DAYS efter, de er håndteret, og med opslaget
 * (docs/RETENTION.md). Kun api og worker læser og skriver, så RLS er slået
 * til uden policies.
 */
export const postComments = pgTable(
  'post_comments',
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    platform: text().$type<PostPlatform>().notNull(),
    // Kommentarens id hos Meta. Unikt, så en kommentar kun hentes én gang.
    metaId: text().notNull().unique(),
    // Navnet på Facebook eller brugernavnet på Instagram.
    author: text().notNull(),
    body: text().notNull(),
    commentedAt: timestamp({ withTimezone: true }).notNull(),
    // Claudes forslag. Tomt, når kommentaren ikke behøver et svar; null, til
    // forslaget er lavet.
    suggestion: text(),
    status: text().$type<PostCommentStatus>().notNull().default('open'),
    // Vores svar, som det blev sendt, og dets id hos Meta.
    reply: text(),
    replyMetaId: text(),
    lastError: text(),
    handledBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    handledAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check('post_comments_platform_check', oneOf('platform', PostPlatformSchema.options)),
    check('post_comments_status_check', oneOf('status', PostCommentStatusSchema.options)),
    index('post_comments_status_idx').on(t.status),
    index('post_comments_post_id_idx').on(t.postId),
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
      subsetOf('profiles', PostProfileSchema.options),
    ),
  ],
).enableRLS();
