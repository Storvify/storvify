import { z } from 'zod';

/**
 * Storvifys egne opslag på Facebook og Instagram. Workeren udgiver godkendte
 * opslag, når `scheduled_at` er nået (apps/worker/src/social).
 */
// rejected: et udkast, vi har sagt nej til. Det udgives aldrig, men bliver
// liggende, så det kan ses, hvad der blev fravalgt.
export const PostStatusSchema = z.enum(['draft', 'approved', 'published', 'failed', 'rejected']);
export type PostStatus = z.infer<typeof PostStatusSchema>;

export const PostPlatformSchema = z.enum(['instagram', 'facebook']);
export type PostPlatform = z.infer<typeof PostPlatformSchema>;

/** Profilen, et opslag udgives på: den danske eller den engelske side og konto. */
export const PostProfileSchema = z.enum(['da', 'en']);
export type PostProfile = z.infer<typeof PostProfileSchema>;

// carousel: flere billeder i ét opslag (carousel_urls), fra admin eller AI-udkastene.
export const PostMediaTypeSchema = z.enum(['image', 'video', 'carousel']);
export type PostMediaType = z.infer<typeof PostMediaTypeSchema>;

/** Offentlig bucket, så Meta kan hente filen ud fra URL'en. */
export const SOCIAL_MEDIA_BUCKET = 'social-media';

/** Et opslag prøves så mange gange (ét forsøg pr. kørsel), før det bliver `failed`. */
export const POST_PUBLISH_MAX_ATTEMPTS = 3;

/** Jobbet, der laver næste uges udkast. Kører torsdag kl. 9 (dansk tid). */
export const GENERATE_WEEKLY_DRAFTS = 'generate-weekly-drafts';

/** Så mange udkast laves der pr. uge (målet er 4-5 udgivne). */
export const WEEKLY_DRAFTS = 8;

/** Jobbet i social-køen, der udgiver de opslag, hvis tidspunkt er nået. */
export const PUBLISH_DUE_POSTS = 'publish-due-posts';

/**
 * Filtyper, admin må uploade til et opslag. Instagram udgiver kun JPEG som
 * billede, så PNG og WebP laves om til JPEG i admin før upload.
 */
export const SocialMediaMimeSchema = z.enum(['image/jpeg', 'video/mp4', 'video/quicktime']);
export type SocialMediaMime = z.infer<typeof SocialMediaMimeSchema>;

/** Hvilken medietype en fil giver i posts.media_type. */
export function socialMediaType(mime: SocialMediaMime): PostMediaType {
  return mime.startsWith('video/') ? 'video' : 'image';
}

/** Graph API-versionen, alle kald til Meta bruger. Fast, så svarene ikke ændrer sig under os; opdateres bevidst. */
export const META_GRAPH_URL = 'https://graph.facebook.com/v26.0';

/** Så mange opslag om ugen skal være godkendt eller udgivet. Målet er 4-5. */
export const WEEKLY_POST_TARGET = 4;

/**
 * Linket i et opslag med UTM, så besøget kan føres tilbage til opslaget:
 * platformen som kilde, kampagnen (navnet som slug, ellers "organic") og
 * opslagets id som indhold. Instagram viser ikke links i teksten, så det
 * bruges kun på Facebook.
 */
export function postLink(linkUrl: string, platform: PostPlatform, postId: string, campaign: string | null = null): string {
  const url = new URL(linkUrl);
  url.searchParams.set('utm_source', platform);
  url.searchParams.set('utm_medium', 'social');
  url.searchParams.set('utm_campaign', (campaign && campaignSlug(campaign)) || 'organic');
  url.searchParams.set('utm_content', postId);
  return url.toString();
}

/** Profilerne, et AI-udkast laves på: kampagnens, hvis det hører til en, ellers begge. */
export function draftProfiles(campaignProfiles: PostProfile[] | null): PostProfile[] {
  return campaignProfiles ?? [...PostProfileSchema.options];
}

/**
 * Linket i et opslag på en profil: profilens landing (dansk eller engelsk) med
 * UTM fra postLink og profilen som utm_term, så besøg kan deles pr. profil.
 */
export function profileLink(
  urls: Record<PostProfile, string>,
  profile: PostProfile,
  platform: PostPlatform,
  postId: string,
  campaign: string | null,
): string {
  const url = new URL(postLink(urls[profile], platform, postId, campaign));
  url.searchParams.set('utm_term', profile);
  return url.toString();
}

/** "Jul 2026" bliver "jul-2026", "Mors dag" bliver "mors-dag". */
export function campaignSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Instagram tillader højst 2.200 tegn i en tekst. */
export const POST_CAPTION_MAX = 2200;

/**
 * Faste tidsrum for opslag (dansk tid): morgen og aften. Kalenderen foreslår
 * dem, og AI-udkastene lægges inden for dem.
 */
export const POST_SLOTS = [
  { from: '06:30', to: '08:00' },
  { from: '20:00', to: '21:30' },
] as const;

/** Et opslag i admin. Kun kladder, godkendte og fejlede kan rettes. */
export const AdminPostSchema = z.object({
  id: z.uuid(),
  status: PostStatusSchema,
  scheduledAt: z.iso.datetime(),
  platforms: z.array(PostPlatformSchema),
  caption: z.string(),
  mediaUrl: z.string(),
  mediaType: PostMediaTypeSchema,
  carouselUrls: z.array(z.string()).nullable(),
  bookId: z.uuid().nullable(),
  bookTitle: z.string().nullable(),
  campaignId: z.uuid().nullable(),
  campaignTitle: z.string().nullable(),
  profile: PostProfileSchema,
  // De to udgaver (da og en) af samme opslag deler et id. Null: kun én udgave.
  groupId: z.uuid().nullable(),
  // Er det sat, får Facebook-opslaget et link til profilens landing (profileLink). Null: intet link.
  linkUrl: z.string().nullable(),
  igMediaId: z.string().nullable(),
  fbPostId: z.string().nullable(),
  attempts: z.number().int(),
  lastError: z.string().nullable(),
  publishedAt: z.iso.datetime().nullable(),
});
export type AdminPost = z.infer<typeof AdminPostSchema>;

export const AdminPostListSchema = z.object({ items: z.array(AdminPostSchema) });
export type AdminPostList = z.infer<typeof AdminPostListSchema>;

/** Opslagene i et tidsrum, fx en uge i kalenderen. */
export const AdminPostFilterSchema = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
});
export type AdminPostFilter = z.infer<typeof AdminPostFilterSchema>;

export const SavePostSchema = z.object({
  scheduledAt: z.iso.datetime(),
  platforms: z.array(PostPlatformSchema).min(1),
  caption: z.string().trim().min(1).max(POST_CAPTION_MAX),
  mediaUrl: z.url(),
  mediaType: PostMediaTypeSchema,
  // Slides i en carousel, i rækkefølge (2-10). Null for billede og video.
  carouselUrls: z.array(z.url()).min(2).max(10).nullable().default(null),
  bookId: z.uuid().nullable(),
  // Linket i Facebook-opslaget. Udeladt: et eksisterende link bevares.
  linkUrl: z.url().nullable().optional(),
  // Kampagnen, opslaget hører til. Udeladt: den eksisterende bevares.
  campaignId: z.uuid().nullable().optional(),
  // Kun kladde eller godkendt; published og failed sætter workeren.
  status: z.enum(['draft', 'approved']),
});
export type SavePost = z.infer<typeof SavePostSchema>;

/** Én udgave af et opslag: tekst og medie til én profil. id: en eksisterende række. */
export const PostVariantSchema = z.object({
  id: z.uuid().nullable(),
  profile: PostProfileSchema,
  caption: z.string().trim().min(1).max(POST_CAPTION_MAX),
  mediaUrl: z.url(),
  mediaType: PostMediaTypeSchema,
  carouselUrls: z.array(z.url()).min(2).max(10).nullable().default(null),
});
export type PostVariant = z.infer<typeof PostVariantSchema>;

/**
 * Et opslag med én eller to udgaver, gemt på én gang. Tidspunkt, status,
 * platforme, bog og kampagne er fælles. removeIds: udgaver, der er fravalgt.
 */
export const SavePostGroupSchema = z.object({
  scheduledAt: z.iso.datetime(),
  platforms: z.array(PostPlatformSchema).min(1),
  bookId: z.uuid().nullable(),
  campaignId: z.uuid().nullable(),
  status: z.enum(['draft', 'approved']),
  variants: z
    .array(PostVariantSchema)
    .min(1)
    .max(2)
    .refine((v) => new Set(v.map((x) => x.profile)).size === v.length, 'Én udgave pr. profil'),
  removeIds: z.array(z.uuid()).default([]),
});
export type SavePostGroup = z.infer<typeof SavePostGroupSchema>;

/** Den danske tekst, der skal oversættes til engelsk (DeepL, kun uden bog). */
export const TranslatePostSchema = z.object({ text: z.string().trim().min(1).max(POST_CAPTION_MAX) });
export type TranslatePost = z.infer<typeof TranslatePostSchema>;

/** Svar på en upload-anmodning: filen sendes direkte til Storage med token. */
export const SocialUploadSchema = z.object({
  path: z.string(),
  token: z.string(),
  publicUrl: z.url(),
  mediaType: PostMediaTypeSchema,
});
export type SocialUpload = z.infer<typeof SocialUploadSchema>;

export const RequestSocialUploadSchema = z.object({ mimeType: SocialMediaMimeSchema });
export type RequestSocialUpload = z.infer<typeof RequestSocialUploadSchema>;

/**
 * Hvad et samtykke dækker: bogens tekst og titel, navnet på den, bogen handler
 * om, fotos og brug i annoncer. Hver ting kræver et ja for sig.
 */
export const ConsentScopeSchema = z.enum(['book', 'name', 'photo', 'ads']);
export type ConsentScope = z.infer<typeof ConsentScopeSchema>;

/** Samtykke til at bruge en bog i opslag og annoncer (marketing_consents). */
export const AdminConsentSchema = z.object({
  id: z.uuid(),
  bookId: z.uuid(),
  bookTitle: z.string(),
  givenBy: z.string(),
  givenAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
  scopes: z.array(ConsentScopeSchema),
});
export type AdminConsent = z.infer<typeof AdminConsentSchema>;

export const AdminConsentListSchema = z.object({ items: z.array(AdminConsentSchema) });
export type AdminConsentList = z.infer<typeof AdminConsentListSchema>;

export const CreateConsentSchema = z.object({
  bookId: z.uuid(),
  givenBy: z.string().trim().min(1).max(200),
  // "YYYY-MM-DD": dagen, det skriftlige ja blev givet.
  givenOn: z.iso.date(),
  scopes: z.array(ConsentScopeSchema).min(1),
});
export type CreateConsent = z.infer<typeof CreateConsentSchema>;

/** Bøger at vælge imellem, når et samtykke registreres. */
export const SocialBookSearchSchema = z.object({ q: z.string().trim().min(1).max(100) });
export const SocialBookListSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), title: z.string(), code: z.string().nullable() })),
});
export type SocialBookList = z.infer<typeof SocialBookListSchema>;

/** Jobbet, der henter tal fra Meta for vores opslag hver nat. */
export const FETCH_POST_METRICS = 'fetch-post-metrics';
/** Jobbet, der hver mandag sender ugens bedste opslag til Google Chat som ads-kandidat. */
export const WEEKLY_ADS_CANDIDATE = 'weekly-ads-candidate';
/** Tal hentes for opslag udgivet inden for så mange dage. Derefter ændrer de sig næsten ikke. */
export const POST_METRICS_DAYS = 30;

/** Idébanken: idéer, anmeldelser og citater, som de ugentlige udkast bygger på. */
export const ContentIdeaKindSchema = z.enum(['idea', 'review', 'quote']);
export type ContentIdeaKind = z.infer<typeof ContentIdeaKindSchema>;

// new: venter på at blive brugt. used: et udkast bygger på den. archived: lagt væk.
export const ContentIdeaStatusSchema = z.enum(['new', 'used', 'archived']);
export type ContentIdeaStatus = z.infer<typeof ContentIdeaStatusSchema>;

export const AdminContentIdeaSchema = z.object({
  id: z.uuid(),
  kind: ContentIdeaKindSchema,
  body: z.string(),
  bookId: z.uuid().nullable(),
  bookTitle: z.string().nullable(),
  status: ContentIdeaStatusSchema,
  createdAt: z.iso.datetime(),
});
export type AdminContentIdea = z.infer<typeof AdminContentIdeaSchema>;

export const AdminContentIdeaListSchema = z.object({ items: z.array(AdminContentIdeaSchema) });
export type AdminContentIdeaList = z.infer<typeof AdminContentIdeaListSchema>;

export const CreateContentIdeaSchema = z.object({
  kind: ContentIdeaKindSchema,
  body: z.string().trim().min(1).max(2000),
  bookId: z.uuid().nullable(),
});
export type CreateContentIdea = z.infer<typeof CreateContentIdeaSchema>;

export const SetContentIdeaStatusSchema = z.object({ status: ContentIdeaStatusSchema });
export type SetContentIdeaStatus = z.infer<typeof SetContentIdeaStatusSchema>;

/** Kampagne (social_campaigns): et tema i en periode, som AI-udkastene bygger på. */
export const AdminCampaignSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  brief: z.string(),
  startsOn: z.iso.date(),
  endsOn: z.iso.date(),
  profiles: z.array(PostProfileSchema),
  // Kampagnens opslag: godkendte og udgivne, og tallene for de udgivne
  // (interaktioner som i Resultater).
  stats: z.object({
    planned: z.number().int(),
    published: z.number().int(),
    interactions: z.number(),
    reach: z.number(),
  }),
});
export type AdminCampaign = z.infer<typeof AdminCampaignSchema>;

export const AdminCampaignListSchema = z.object({ items: z.array(AdminCampaignSchema) });
export type AdminCampaignList = z.infer<typeof AdminCampaignListSchema>;

export const CreateCampaignSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    brief: z.string().trim().min(1).max(2000),
    startsOn: z.iso.date(),
    endsOn: z.iso.date(),
    // Profilerne, kampagnen gælder for. Mors dag ligger fx ikke samme dag i UK.
    profiles: z
      .array(PostProfileSchema)
      .min(1)
      .refine((p) => new Set(p).size === p.length, 'Hver profil én gang')
      .default(['da', 'en']),
  })
  .refine((c) => c.endsOn >= c.startsOn, { path: ['endsOn'], message: 'Slutter før den starter' });
export type CreateCampaign = z.infer<typeof CreateCampaignSchema>;

/** Resultater i admin: perioden i dage. */
export const SOCIAL_RESULT_DAYS = [30, 90] as const;
export const SocialResultsFilterSchema = z.object({
  days: z.coerce.number().pipe(z.literal(SOCIAL_RESULT_DAYS)).default(30),
  // Udeladt: begge profiler.
  profile: PostProfileSchema.optional(),
});
export type SocialResultsFilter = z.infer<typeof SocialResultsFilterSchema>;

/** Et tidsrum i POST_SLOTS: morgen eller aften. */
export const PostSlotSchema = z.enum(['morning', 'evening']);
export type PostSlot = z.infer<typeof PostSlotSchema>;

const ResultGroupSchema = z.object({
  posts: z.number().int(),
  avgInteractions: z.number(),
  avgReach: z.number(),
});

export const SocialResultPostSchema = z.object({
  id: z.uuid(),
  caption: z.string(),
  mediaType: PostMediaTypeSchema,
  mediaUrl: z.string(),
  campaignTitle: z.string().nullable(),
  profile: PostProfileSchema,
  publishedAt: z.iso.datetime(),
  slot: PostSlotSchema,
  interactions: z.number(),
  reach: z.number(),
  permalinks: z.array(z.string()),
});
export type SocialResultPost = z.infer<typeof SocialResultPostSchema>;

/**
 * Tal for de udgivne opslag i perioden (post_metrics). Interaktioner tæller
 * delinger og gemte dobbelt (topPosts i @storvify/db). Opslag uden tal endnu
 * er ikke med.
 */
export const SocialResultsSchema = z.object({
  days: z.number().int(),
  posts: z.number().int(),
  reach: z.number(),
  interactions: z.number(),
  byFormat: z.array(ResultGroupSchema.extend({ mediaType: PostMediaTypeSchema })),
  bySlot: z.array(ResultGroupSchema.extend({ slot: PostSlotSchema })),
  // Flest interaktioner først. Den første er kandidaten til en annonce.
  top: z.array(SocialResultPostSchema),
});
export type SocialResults = z.infer<typeof SocialResultsSchema>;
