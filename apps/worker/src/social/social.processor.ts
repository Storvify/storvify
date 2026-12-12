import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import {
  activeBookTextConsent,
  books,
  marketingConsents,
  postMetrics,
  posts,
  socialCampaigns,
  stockPhotos,
  type Db,
} from '@storvify/db';
import {
  DESCRIBE_PHOTO,
  POST_PUBLISH_MAX_ATTEMPTS,
  profileLink,
  PUBLISH_DUE_POSTS,
  QUEUES,
  TAKE_DOWN_POSTS,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, arrayOverlaps, eq, inArray, isNotNull, lte, notInArray, or } from 'drizzle-orm';
import { marketingAiHooks } from '../ai/budget';
import { DB } from '../db/db.module';
import { notifyGoogleChat } from './google-chat';
import { ENV } from 'varlock/env';
import { removeMedia, socialMediaUrl } from './media-files';
import { deleteFacebook, deleteInstagram, publishFacebook, publishInstagram } from './meta';
import { describePhoto } from './photos/describe';
import { scheduleInProduction } from '../schedule';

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
 *
 * Hver time (og straks, når api'en trækker et samtykke tilbage) slettes
 * udgivne opslag om en bog uden aktivt samtykke hos Meta, og så rækken og
 * filerne (docs/MARKETING.md).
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
    await scheduleInProduction(this.queue, PUBLISH_DUE_POSTS, { every: 5 * 60 * 1000 });
    await scheduleInProduction(this.queue, TAKE_DOWN_POSTS, { every: 60 * 60 * 1000 });
  }

  // Workeren kører ét job ad gangen i køen, så to kørsler rører aldrig samme
  // opslag samtidig.
  async process(job: Job): Promise<void> {
    if (job.name === DESCRIBE_PHOTO) return this.describe((job.data as { photoId: string }).photoId);
    if (job.name === TAKE_DOWN_POSTS) return this.takeDown();
    const due = await this.db
      .select()
      .from(posts)
      .where(and(eq(posts.status, 'approved'), lte(posts.scheduledAt, new Date())))
      .orderBy(posts.scheduledAt);
    for (const post of due) await this.publish(post);
  }

  // Et nyt foto i biblioteket: Claude foreslår beskrivelsen og om der er
  // mennesker på det, og så kan det vælges i ugens udkast.
  private async describe(photoId: string): Promise<void> {
    const [photo] = await this.db.select().from(stockPhotos).where(eq(stockPhotos.id, photoId));
    if (!photo || photo.status !== 'describing') return;
    const { description, hasPeople } = await describePhoto(
      marketingAiHooks(this.db),
      socialMediaUrl(photo.path),
    );
    await this.db
      .update(stockPhotos)
      .set({ description, hasPeople, status: 'ready' })
      .where(and(eq(stockPhotos.id, photoId), eq(stockPhotos.status, 'describing')));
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

  private async takeDown(): Promise<void> {
    const consented = this.db
      .select({ bookId: marketingConsents.bookId })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(activeBookTextConsent);
    const withdrawn = await this.db
      .select()
      .from(posts)
      .where(
        and(
          isNotNull(posts.bookId),
          or(isNotNull(posts.igMediaId), isNotNull(posts.fbPostId)),
          notInArray(posts.bookId, consented),
        ),
      );
    for (const post of withdrawn) await this.takeDownPost(post);
  }

  private async takeDownPost(post: Post): Promise<void> {
    let { igMediaId, fbPostId } = post;
    const errors: string[] = [];
    // Hvert id nulstilles, når platformen er slettet, så et nyt forsøg kun
    // prøver den, der mangler.
    try {
      if (igMediaId) await deleteInstagram(igMediaId);
      igMediaId = null;
    } catch (error) {
      errors.push(`Instagram: ${(error as Error).message}`);
    }
    try {
      if (fbPostId) await deleteFacebook(fbPostId, post.profile);
      fbPostId = null;
    } catch (error) {
      errors.push(`Facebook: ${(error as Error).message}`);
    }

    if (errors.length > 0) {
      const message = errors.join(' ');
      await this.db.update(posts).set({ igMediaId, fbPostId, lastError: message }).where(eq(posts.id, post.id));
      // Besked én gang pr. fejl, ikke hver time.
      if (message === post.lastError) return;
      this.logger.error(`Post ${post.id} could not be taken down: ${message}`);
      const links = await this.db
        .select({ permalink: postMetrics.permalink })
        .from(postMetrics)
        .where(and(eq(postMetrics.postId, post.id), isNotNull(postMetrics.permalink)));
      await notifyGoogleChat(
        `Opslag ${post.id} på den ${post.profile === 'da' ? 'danske' : 'engelske'} profil bruger en bog uden samtykke og kunne ikke slettes hos Meta. Slet det i hånden: ${
          links.map((l) => l.permalink).join(' ') || '(intet link)'
        }. Fejl: ${message}`,
      );
      return;
    }

    await this.db.delete(posts).where(eq(posts.id, post.id));
    this.logger.log(`Took down post ${post.id}`);
    // Filerne slettes kun, hvis intet andet opslag bruger dem (fx den anden udgave).
    // Grafikken med originalfotoet (uneditedMediaUrl) har også bogens tekst.
    const urls = [post.mediaUrl, ...(post.carouselUrls ?? []), ...(post.uneditedMediaUrl ? [post.uneditedMediaUrl] : [])];
    const used = await this.db
      .select({ mediaUrl: posts.mediaUrl, carouselUrls: posts.carouselUrls, uneditedMediaUrl: posts.uneditedMediaUrl })
      .from(posts)
      .where(
        or(inArray(posts.mediaUrl, urls), arrayOverlaps(posts.carouselUrls, urls), inArray(posts.uneditedMediaUrl, urls)),
      );
    const inUse = new Set(
      used.flatMap((p) => [p.mediaUrl, ...(p.carouselUrls ?? []), ...(p.uneditedMediaUrl ? [p.uneditedMediaUrl] : [])]),
    );
    try {
      await removeMedia(urls.filter((url) => !inUse.has(url)));
    } catch (error) {
      this.logger.error(`Media for post ${post.id} not removed: ${(error as Error).message}`);
    }
  }

  private async hasConsent(bookId: string): Promise<boolean> {
    const [consent] = await this.db
      .select({ id: marketingConsents.id })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(and(eq(marketingConsents.bookId, bookId), activeBookTextConsent))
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
