import { z } from 'zod';

/**
 * Storvifys egne opslag på Facebook og Instagram. Workeren udgiver godkendte
 * opslag, når `scheduled_at` er nået (apps/worker/src/social).
 */
export const PostStatusSchema = z.enum(['draft', 'approved', 'published', 'failed']);
export type PostStatus = z.infer<typeof PostStatusSchema>;

export const PostPlatformSchema = z.enum(['instagram', 'facebook']);
export type PostPlatform = z.infer<typeof PostPlatformSchema>;

export const PostMediaTypeSchema = z.enum(['image', 'video']);
export type PostMediaType = z.infer<typeof PostMediaTypeSchema>;

/** Offentlig bucket, så Meta kan hente filen ud fra URL'en. */
export const SOCIAL_MEDIA_BUCKET = 'social-media';

/** Et opslag prøves så mange gange (ét forsøg pr. kørsel), før det bliver `failed`. */
export const POST_PUBLISH_MAX_ATTEMPTS = 3;

/** Jobbet i social-køen, der udgiver de opslag, hvis tidspunkt er nået. */
export const PUBLISH_DUE_POSTS = 'publish-due-posts';
