import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { books, marketingConsents, posts, socialCampaigns, type Db } from '@storvify/db';
import { POST_PUBLISH_MAX_ATTEMPTS, profileLink, PUBLISH_DUE_POSTS, QUEUES } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, arrayContains, eq, isNull, lte } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { notifyGoogleChat } from './google-chat';
import { ENV } from 'varlock/env';
import { publishFacebook, publishInstagram } from './meta';

// Landingen pr. profil. linkUrl på opslaget siger kun, at der skal være et link.
const LANDING = { da: ENV.WEB_URL_DA, en: ENV.WEB_URL_EN };

type Post = typeof posts.$inferSelect;

/**
 * Udgiver vores egne opslag. Hvert 5. minut tages godkendte opslag, hvis
 * `scheduled_at` er nået, og udgives på deres platforme. Et opslag, der
 * fejler, prøves igen næste gang, op til POST_PUBLISH_MAX_ATTEMPTS, og bliver
 * så `failed` med besked i Google Chat. Et opslag med en bog udgives kun, hvis
 * bogen har et aktivt samtykke til bogens tekst i marketing_consents.
 * Facebook-opslaget får linket med UTM til sidst i teksten.
 */
@Processor(QUEUES.social)
export class SocialProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(SocialProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.social) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await this.queue.upsertJobScheduler(PUBLISH_DUE_POSTS, { every: 5 * 60 * 1000 });
  }

  // Køen har kun ét job, og workeren kører ét job ad gangen, så to kørsler
  // udgiver aldrig samme opslag samtidig.
  async process(): Promise<void> {
    const due = await this.db
      .select()
      .from(posts)
      .where(and(eq(posts.status, 'approved'), lte(posts.scheduledAt, new Date())))
      .orderBy(posts.scheduledAt);
    for (const post of due) await this.publish(post);
  }

  private async publish(post: Post): Promise<void> {
    if (post.bookId && !(await this.hasConsent(post.bookId))) {
      return this.fail(post, post.attempts, 'Bogen har intet aktivt samtykke i marketing_consents');
    }
    const media = {
      caption: post.caption,
      mediaUrl: post.mediaUrl,
      mediaType: post.mediaType,
      carouselUrls: post.carouselUrls,
    };
    try {
      // Hvert id gemmes straks, så et nyt forsøg ikke udgiver dobbelt på den
      // platform, der allerede lykkedes.
      if (post.platforms.includes('instagram') && !post.igMediaId) {
        const igMediaId = await publishInstagram(media, post.profile);
        await this.db.update(posts).set({ igMediaId }).where(eq(posts.id, post.id));
      }
      if (post.platforms.includes('facebook') && !post.fbPostId) {
        const caption = post.linkUrl
          ? `${post.caption}\n\n${profileLink(LANDING, post.profile, 'facebook', post.id, await this.campaignTitle(post.campaignId))}`
          : post.caption;
        const fbPostId = await publishFacebook({ ...media, caption }, post.profile);
        await this.db.update(posts).set({ fbPostId }).where(eq(posts.id, post.id));
      }
      await this.db
        .update(posts)
        .set({ status: 'published', publishedAt: new Date(), lastError: null })
        .where(eq(posts.id, post.id));
      this.logger.log(`Published post ${post.id}`);
    } catch (error) {
      const attempts = post.attempts + 1;
      const message = (error as Error).message;
      if (attempts >= POST_PUBLISH_MAX_ATTEMPTS) return this.fail(post, attempts, message);
      this.logger.warn(`Post ${post.id} failed (attempt ${attempts}): ${message}`);
      await this.db.update(posts).set({ attempts, lastError: message }).where(eq(posts.id, post.id));
    }
  }

  private async hasConsent(bookId: string): Promise<boolean> {
    const [consent] = await this.db
      .select({ id: marketingConsents.id })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(
        and(
          eq(marketingConsents.bookId, bookId),
          isNull(marketingConsents.revokedAt),
          arrayContains(marketingConsents.scopes, ['book']),
          isNull(books.deletedAt),
        ),
      )
      .limit(1);
    return Boolean(consent);
  }

  private async fail(post: Post, attempts: number, message: string): Promise<void> {
    this.logger.error(`Post ${post.id} failed: ${message}`);
    await this.db
      .update(posts)
      .set({ status: 'failed', attempts, lastError: message })
      .where(eq(posts.id, post.id));
    await notifyGoogleChat(`Opslag ${post.id} (planlagt ${post.scheduledAt.toISOString()}) blev ikke udgivet: ${message}`);
  }

  // Kampagnens navn til utm_campaign; null uden kampagne.
  private async campaignTitle(id: string | null): Promise<string | null> {
    if (!id) return null;
    const [row] = await this.db
      .select({ title: socialCampaigns.title })
      .from(socialCampaigns)
      .where(eq(socialCampaigns.id, id));
    return row?.title ?? null;
  }
}
