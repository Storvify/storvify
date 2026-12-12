import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { postMetrics, posts, topPosts, type Db } from '@storvify/db';
import {
  FETCH_POST_METRICS,
  POST_METRICS_DAYS,
  QUEUES,
  TIME_ZONE,
  WEEKLY_ADS_CANDIDATE,
  danishDay,
  type PostPlatform,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, eq, gte } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { notifyGoogleChat } from '../social/google-chat';
import { facebookInsights, instagramInsights, type MetaInsights } from '../social/meta';
import { scheduleInProduction } from '../schedule';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Henter tal fra Meta for vores udgivne opslag hver nat (post_metrics), og
 * sender hver mandag ugens bedste opslag til Google Chat som kandidat til en
 * annonce. Beskeden har kun tal, id og links, intet om bogen eller personer.
 * Annoncen laves af os i Ads Manager; intet her bruger penge.
 */
@Processor(QUEUES.socialMetrics)
export class SocialMetricsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(SocialMetricsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.socialMetrics) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    const tz = TIME_ZONE;
    await scheduleInProduction(this.queue, FETCH_POST_METRICS, { pattern: '0 4 * * *', tz });
    // Efter nattens tal, så ugen er med.
    await scheduleInProduction(this.queue, WEEKLY_ADS_CANDIDATE, { pattern: '0 8 * * 1', tz });
  }

  async process(job: Job): Promise<void> {
    if (job.name === WEEKLY_ADS_CANDIDATE) return this.adsCandidate();
    return this.fetchMetrics();
  }

  private async fetchMetrics(): Promise<void> {
    const recent = await this.db
      .select({ id: posts.id, igMediaId: posts.igMediaId, fbPostId: posts.fbPostId, profile: posts.profile })
      .from(posts)
      .where(and(eq(posts.status, 'published'), gte(posts.publishedAt, new Date(Date.now() - POST_METRICS_DAYS * DAY_MS))));
    let failed = 0;
    for (const post of recent) {
      const sources: [PostPlatform, string | null, (id: string) => Promise<MetaInsights>][] = [
        ['instagram', post.igMediaId, instagramInsights],
        ['facebook', post.fbPostId, (id) => facebookInsights(id, post.profile)],
      ];
      for (const [platform, metaId, fetchInsights] of sources) {
        if (!metaId) continue;
        try {
          const values = { ...(await fetchInsights(metaId)), fetchedAt: new Date() };
          await this.db
            .insert(postMetrics)
            .values({ postId: post.id, platform, ...values })
            .onConflictDoUpdate({ target: [postMetrics.postId, postMetrics.platform], set: values });
        } catch (error) {
          // Ét opslag, Meta ikke vil give tal for, stopper ikke resten.
          failed++;
          this.logger.error(`Insights for post ${post.id} on ${platform} failed: ${(error as Error).message}`);
        }
      }
    }
    this.logger.log(`Fetched metrics for ${recent.length} posts (${failed} failed)`);
  }

  private async adsCandidate(): Promise<void> {
    const [best] = await topPosts(this.db, new Date(Date.now() - 7 * DAY_MS), 1);
    if (!best) {
      this.logger.log('No published posts with metrics this week');
      return;
    }
    await notifyGoogleChat(
      [
        `Ugens bedste opslag, kandidat til en annonce: ${best.interactions} interaktioner, rækkevidde ${best.reach}.`,
        ...best.permalinks,
        `Admin: ${ENV.ADMIN_URL}/calendar?week=${danishDay(best.publishedAt!)}`,
      ].join('\n'),
    );
  }
}
