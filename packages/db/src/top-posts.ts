import { and, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import type { PostProfile } from '@storvify/shared';
import type { Db } from './client';
import { postMetrics, posts, socialCampaigns } from './schema';

/**
 * Interaktioner pr. opslag på tværs af platforme: likes, kommentarer,
 * delinger og gemte. Delinger og gemte tæller dobbelt, fordi de siger mest om,
 * at indholdet rammer, og det er dem, en annonce skal bygge på.
 */
const interactions = sql<number>`sum(coalesce(${postMetrics.likes}, 0) + coalesce(${postMetrics.comments}, 0) + 2 * coalesce(${postMetrics.shares}, 0) + 2 * coalesce(${postMetrics.saves}, 0))`.mapWith(Number);
const reach = sql<number>`sum(coalesce(${postMetrics.reach}, 0))`.mapWith(Number);

/**
 * De bedste opslag udgivet siden `since`, flest interaktioner først, evt. kun
 * på én profil eller i én kampagne. Bruges af workeren (udkast og ugens
 * annoncekandidat) og af api'en (Resultater i admin).
 */
export function topPosts(db: Db, since: Date, limit: number, profile?: PostProfile, campaignId?: string) {
  return db
    .select({
      id: posts.id,
      caption: posts.caption,
      mediaType: posts.mediaType,
      mediaUrl: posts.mediaUrl,
      campaignId: posts.campaignId,
      campaignTitle: socialCampaigns.title,
      profile: posts.profile,
      publishedAt: posts.publishedAt,
      interactions,
      reach,
      permalinks: sql<string[]>`array_remove(array_agg(${postMetrics.permalink}), null)`,
    })
    .from(posts)
    .innerJoin(postMetrics, eq(postMetrics.postId, posts.id))
    .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
    .where(
      and(
        eq(posts.status, 'published'),
        isNotNull(posts.publishedAt),
        gte(posts.publishedAt, since),
        profile ? eq(posts.profile, profile) : undefined,
        campaignId ? eq(posts.campaignId, campaignId) : undefined,
      ),
    )
    .groupBy(posts.id, socialCampaigns.id)
    .orderBy(desc(interactions), desc(reach))
    .limit(limit);
}
