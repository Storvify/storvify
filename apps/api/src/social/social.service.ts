import { InjectQueue } from '@nestjs/bullmq';
import { BadGatewayException, BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { activeBookTextConsent, books, contentIdeas, marketingConsents, postSales, posts, socialCampaigns, topPosts, type Db } from '@storvify/db';
import {
  addMoney,
  BRAND_ASSET_PREFIX,
  GENERATE_WEEKLY_DRAFTS,
  POST_FEEDBACK_LIMIT,
  PostSlotSchema,
  postSlotOf,
  QUEUES,
  STOCK_PHOTO_PREFIX,
  TAKE_DOWN_POSTS,
  socialMediaType,
  type AdminCampaign,
  type AdminCampaignList,
  type AdminConsent,
  type AdminConsentList,
  type AdminContentIdea,
  type AdminContentIdeaList,
  type AdminPost,
  type AdminPostFilter,
  type AdminPostList,
  type PostFeedback,
  type CreateCampaign,
  type CreateConsent,
  type CreateContentIdea,
  type PostMediaType,
  type RequestSocialUpload,
  type SavePost,
  type SavePostGroup,
  type SetContentIdeaStatus,
  type SocialBookList,
  type SocialResultPost,
  type SocialResults,
  type SocialResultsFilter,
  type SocialUpload,
} from '@storvify/shared';
import { and, arrayOverlaps, asc, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { TranslationService } from '../translation/translation.service';
import { PostVisitsService } from './post-visits.service';
import { SocialStorage } from './social-storage';

const EXTENSION: Record<RequestSocialUpload['mimeType'], string> = {
  'image/jpeg': 'jpg',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

// Kun disse kan rettes. Et udgivet opslag ligger allerede hos Meta.
const EDITABLE = ['draft', 'approved', 'failed'] as const;

/** Kolonnerne med et opslags filer: medie, karrusel og grafikken med originalfotoet. */
const mediaColumns = { mediaUrl: posts.mediaUrl, carouselUrls: posts.carouselUrls, uneditedMediaUrl: posts.uneditedMediaUrl };
type PostMedia = { mediaUrl: string; carouselUrls: string[] | null; uneditedMediaUrl: string | null };
const mediaOf = (post: PostMedia) => [post.mediaUrl, ...(post.carouselUrls ?? []), ...(post.uneditedMediaUrl ? [post.uneditedMediaUrl] : [])];

export const postColumns = {
  id: posts.id,
  status: posts.status,
  scheduledAt: posts.scheduledAt,
  platforms: posts.platforms,
  caption: posts.caption,
  mediaUrl: posts.mediaUrl,
  mediaType: posts.mediaType,
  carouselUrls: posts.carouselUrls,
  bookId: posts.bookId,
  bookTitle: books.title,
  campaignId: posts.campaignId,
  campaignTitle: socialCampaigns.title,
  profile: posts.profile,
  groupId: posts.groupId,
  photoId: posts.photoId,
  uneditedMediaUrl: posts.uneditedMediaUrl,
  linkUrl: posts.linkUrl,
  igMediaId: posts.igMediaId,
  fbPostId: posts.fbPostId,
  attempts: posts.attempts,
  lastError: posts.lastError,
  publishedAt: posts.publishedAt,
  liked: posts.liked,
  feedbackReasons: posts.feedbackReasons,
  feedbackNote: posts.feedbackNote,
};

type PostRow = {
  [K in keyof typeof postColumns]: K extends 'bookTitle' | 'campaignTitle'
    ? string | null
    : (typeof posts.$inferSelect)[Exclude<K, 'bookTitle' | 'campaignTitle'>];
};

export function toPost(row: PostRow): AdminPost {
  return {
    ...row,
    scheduledAt: row.scheduledAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
  };
}

const ideaColumns = {
  id: contentIdeas.id,
  kind: contentIdeas.kind,
  body: contentIdeas.body,
  bookId: contentIdeas.bookId,
  bookTitle: books.title,
  status: contentIdeas.status,
  createdAt: contentIdeas.createdAt,
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Så mange af de bedste opslag vises i Resultater.
const TOP_POSTS = 10;

// Højst så mange opslag i en periode. Vi udgiver 4-5 om ugen, så 90 dage er under 100.
const RESULT_POSTS = 500;

const campaignColumns = {
  id: socialCampaigns.id,
  title: socialCampaigns.title,
  brief: socialCampaigns.brief,
  startsOn: socialCampaigns.startsOn,
  endsOn: socialCampaigns.endsOn,
  profiles: socialCampaigns.profiles,
};

// Alle udgivne opslag med tal, til kampagnernes tal. Langt over det, vi udgiver.
const ALL_POSTS = 10_000;

/** Antal og gennemsnit for en gruppe opslag. */
function group(items: SocialResultPost[]) {
  const avg = (pick: (p: SocialResultPost) => number) =>
    items.length ? items.reduce((sum, p) => sum + pick(p), 0) / items.length : 0;
  return { posts: items.length, avgInteractions: avg((p) => p.interactions), avgReach: avg((p) => p.reach) };
}

function toIdea(row: Omit<AdminContentIdea, 'createdAt'> & { createdAt: Date }): AdminContentIdea {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

/**
 * Vores egne opslag og samtykkerne til at bruge bøger i dem. Kun for os
 * (StaffGuard i controlleren). Workeren udgiver de godkendte
 * (apps/worker/src/social).
 */
@Injectable()
export class SocialService {
  private readonly logger = new Logger(SocialService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly storage: SocialStorage,
    @InjectQueue(QUEUES.socialDrafts) private readonly drafts: Queue,
    private readonly translation: TranslationService,
    @InjectQueue(QUEUES.social) private readonly social: Queue,
    private readonly visits: PostVisitsService,
  ) {}

  /**
   * Laver næste uges udkast nu i stedet for torsdag (samme job). Et fast job-id,
   * så to klik ikke laver dobbelt, mens jobbet venter eller kører. Ugen
   * springes stadig over, hvis den har udkast nok.
   */
  async generateDraftsNow(): Promise<void> {
    await this.drafts.add(GENERATE_WEEKLY_DRAFTS, {}, { jobId: 'drafts-now', removeOnComplete: true, removeOnFail: true });
  }

  async list(filter: AdminPostFilter): Promise<AdminPostList> {
    const rows = await this.db
      .select(postColumns)
      .from(posts)
      .leftJoin(books, eq(books.id, posts.bookId))
      .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
      .where(and(gte(posts.scheduledAt, new Date(filter.from)), lt(posts.scheduledAt, new Date(filter.to))))
      .orderBy(asc(posts.scheduledAt));
    return { items: rows.map(toPost) };
  }

  async create(input: SavePost): Promise<AdminPost> {
    await this.checkConsent(input);
    const [row] = await this.db.insert(posts).values(this.values(input)).returning({ id: posts.id });
    return this.get(row!.id);
  }

  async update(id: string, input: SavePost): Promise<AdminPost> {
    await this.checkConsent(input);
    // Godkendes et fejlet opslag igen, starter forsøgene forfra. Platformen, der
    // allerede lykkedes, springes over (ig_media_id/fb_post_id bevares).
    const [row] = await this.db
      .update(posts)
      .set({ ...this.values(input), uneditedMediaUrl: keepUnedited(input.mediaUrl), attempts: 0, lastError: null })
      .where(and(eq(posts.id, id), inArray(posts.status, [...EDITABLE])))
      .returning({ id: posts.id });
    if (!row) throw new NotFoundException();
    // Den anden udgave følger med: samme tidspunkt, status, platforme, bog og kampagne.
    await this.syncGroup(id);
    return this.get(id);
  }

  // Kun et udkast kan afvises. Det bliver liggende, men udgives aldrig. Den
  // anden udgave afvises med, hvis den også er et udkast.
  async reject(id: string): Promise<AdminPost> {
    const [row] = await this.db
      .update(posts)
      .set({ status: 'rejected' })
      .where(and(eq(posts.id, id), eq(posts.status, 'draft')))
      .returning({ id: posts.id, groupId: posts.groupId });
    if (!row) throw new NotFoundException();
    if (row.groupId) {
      await this.db
        .update(posts)
        .set({ status: 'rejected' })
        .where(and(eq(posts.groupId, row.groupId), eq(posts.status, 'draft')));
    }
    return this.get(id);
  }

  /**
   * Vores smag om et opslag, på begge udgaver, så ugens AI-udkast kan lære af
   * det (workeren, taste.ts). Alt tomt fjerner det igen. Gælder alle statusser,
   * også et udgivet opslag, vi gerne vil have mere af.
   */
  async setFeedback(id: string, input: PostFeedback): Promise<AdminPost> {
    const [row] = await this.db.select({ groupId: posts.groupId }).from(posts).where(eq(posts.id, id));
    if (!row) throw new NotFoundException();
    const empty = !input.liked && input.reasons.length === 0 && !input.note;
    await this.db
      .update(posts)
      .set({ liked: input.liked, feedbackReasons: input.reasons, feedbackNote: input.note, feedbackAt: empty ? null : new Date() })
      .where(row.groupId ? eq(posts.groupId, row.groupId) : eq(posts.id, id));
    return this.get(id);
  }

  /** Det, AI'en har lært: opslag med vores smag, nyeste først, én udgave pr. opslag. */
  async feedback(): Promise<AdminPostList> {
    const rows = await this.db
      .select(postColumns)
      .from(posts)
      .leftJoin(books, eq(books.id, posts.bookId))
      .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
      .where(and(isNotNull(posts.feedbackAt), or(isNull(posts.groupId), eq(posts.profile, 'da'))))
      .orderBy(desc(posts.feedbackAt))
      .limit(POST_FEEDBACK_LIMIT);
    return { items: rows.map(toPost) };
  }

  /**
   * Sletter et opslag, der ikke ligger hos Meta, og den anden udgave med, hvis
   * den heller ikke gør. Et udgivet opslag, eller et fejlet, hvor én platform
   * nåede at lykkes, kan ikke slettes her.
   */
  async remove(id: string): Promise<void> {
    const onlyOurs = and(
      inArray(posts.status, [...EDITABLE, 'rejected']),
      isNull(posts.igMediaId),
      isNull(posts.fbPostId),
    );
    const removed = await this.db.transaction(async (tx) => {
      const [row] = await tx.select({ groupId: posts.groupId }).from(posts).where(eq(posts.id, id));
      if (!row) throw new NotFoundException();
      const deleted = await tx.delete(posts).where(and(eq(posts.id, id), onlyOurs)).returning(mediaColumns);
      if (deleted.length === 0) throw new ConflictException('Opslaget ligger hos Meta');
      if (row.groupId) {
        deleted.push(...(await tx.delete(posts).where(and(eq(posts.groupId, row.groupId), onlyOurs)).returning(mediaColumns)));
      }
      return deleted;
    });
    await this.removeUnusedMedia(removed);
  }

  /**
   * Sletter filerne fra slettede opslag i social-media, når intet andet opslag
   * bruger dem. Fotos i biblioteket og brand-elementer har deres egne rækker
   * og bliver. Fejler Storage, er opslaget stadig slettet; filen bliver liggende.
   */
  private async removeUnusedMedia(removed: PostMedia[]): Promise<void> {
    const urls = [...new Set(removed.flatMap(mediaOf))];
    if (urls.length === 0) return;
    const used = await this.db
      .select(mediaColumns)
      .from(posts)
      .where(or(inArray(posts.mediaUrl, urls), arrayOverlaps(posts.carouselUrls, urls), inArray(posts.uneditedMediaUrl, urls)));
    const inUse = new Set(used.flatMap(mediaOf));
    const paths = urls
      .filter((url) => !inUse.has(url))
      .flatMap((url) => this.storage.pathOf(url) ?? [])
      .filter((path) => !path.startsWith(STOCK_PHOTO_PREFIX) && !path.startsWith(BRAND_ASSET_PREFIX));
    try {
      await this.storage.removeMany(paths);
    } catch (error) {
      this.logger.error(`Media not removed: ${(error as Error).message}`);
    }
  }

  /**
   * Gemmer et opslag med én eller to udgaver i én transaktion. To udgaver får
   * samme group_id. En fravalgt udgave slettes, medmindre den er udgivet (den
   * ligger hos Meta og kan ikke fravælges).
   */
  async saveGroup(input: SavePostGroup): Promise<AdminPostList> {
    await this.checkBookConsent(input.bookId);
    for (const variant of input.variants) {
      if (variant.mediaType === 'carousel' && !variant.carouselUrls) throw new BadRequestException('A carousel needs slides');
    }
    let removed: PostMedia[] = [];
    const ids = await this.db.transaction(async (tx) => {
      if (input.removeIds.length > 0) {
        removed = await tx
          .delete(posts)
          .where(and(inArray(posts.id, input.removeIds), inArray(posts.status, [...EDITABLE, 'rejected'])))
          .returning(mediaColumns);
        if (removed.length !== input.removeIds.length) throw new ConflictException('En udgivet udgave kan ikke fravælges');
      }
      const existingId = input.variants.find((v) => v.id)?.id;
      const [existing] = existingId
        ? await tx.select({ groupId: posts.groupId }).from(posts).where(eq(posts.id, existingId))
        : [];
      const groupId = input.variants.length > 1 ? (existing?.groupId ?? randomUUID()) : null;
      const saved: string[] = [];
      for (const variant of input.variants) {
        const values = {
          status: input.status,
          scheduledAt: new Date(input.scheduledAt),
          platforms: input.platforms,
          bookId: input.bookId,
          campaignId: input.campaignId,
          profile: variant.profile,
          groupId,
          caption: variant.caption,
          mediaUrl: variant.mediaUrl,
          mediaType: variant.mediaType,
          carouselUrls: variant.mediaType === 'carousel' ? variant.carouselUrls : null,
        };
        if (variant.id) {
          // linkUrl på en eksisterende udgave (fx et AI-udkast) røres ikke.
          const [row] = await tx
            .update(posts)
            .set({ ...values, uneditedMediaUrl: keepUnedited(variant.mediaUrl), attempts: 0, lastError: null })
            .where(and(eq(posts.id, variant.id), inArray(posts.status, [...EDITABLE])))
            .returning({ id: posts.id });
          if (row) {
            saved.push(row.id);
            continue;
          }
          // En udgivet udgave ligger hos Meta og ændres ikke, men bliver i gruppen.
          const [published] = await tx
            .select({ id: posts.id })
            .from(posts)
            .where(and(eq(posts.id, variant.id), eq(posts.status, 'published')));
          if (!published) throw new NotFoundException();
          saved.push(published.id);
        } else {
          // Et nyt opslag fra editoren har intet link, som i dag. Fra et
          // AI-forslag følger fotoet og grafikken med originalfotoet med.
          const [row] = await tx
            .insert(posts)
            .values({
              ...values,
              ideaId: input.ideaId ?? null,
              photoId: variant.photoId ?? null,
              uneditedMediaUrl: variant.uneditedMediaUrl ?? null,
            })
            .returning({ id: posts.id });
          saved.push(row!.id);
        }
      }
      // Idéen er brugt, når et opslag bygger på den.
      if (input.ideaId) {
        await tx.update(contentIdeas).set({ status: 'used' }).where(eq(contentIdeas.id, input.ideaId));
      }
      return saved;
    });
    await this.removeUnusedMedia(removed);
    return { items: await Promise.all(ids.map((id) => this.get(id))) };
  }

  /** Den danske tekst på britisk engelsk. Kun vores egen tekst, aldrig en bogs. */
  async translate(text: string): Promise<{ text: string }> {
    const [translated] = await this.translation.translate([text], 'da', 'en');
    if (!translated) throw new BadGatewayException('Oversættelsen fejlede');
    return { text: translated };
  }

  /** Kopierer de fælles felter fra en udgave til den anden i gruppen, hvis den kan rettes. */
  private async syncGroup(id: string): Promise<void> {
    const [row] = await this.db
      .select({
        groupId: posts.groupId,
        status: posts.status,
        scheduledAt: posts.scheduledAt,
        platforms: posts.platforms,
        bookId: posts.bookId,
        campaignId: posts.campaignId,
      })
      .from(posts)
      .where(eq(posts.id, id));
    if (!row?.groupId) return;
    const { groupId, ...fields } = row;
    await this.db
      .update(posts)
      .set({ ...fields, attempts: 0, lastError: null })
      .where(and(eq(posts.groupId, groupId), ne(posts.id, id), inArray(posts.status, [...EDITABLE])));
  }

  async requestUpload(input: RequestSocialUpload): Promise<SocialUpload> {
    const path = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${EXTENSION[input.mimeType]}`;
    const { token, publicUrl } = await this.storage.signedUpload(path);
    return { path, token, publicUrl, mediaType: socialMediaType(input.mimeType) };
  }

  async consents(): Promise<AdminConsentList> {
    const rows = await this.db
      .select({
        id: marketingConsents.id,
        bookId: marketingConsents.bookId,
        bookTitle: books.title,
        givenBy: marketingConsents.givenBy,
        givenAt: marketingConsents.givenAt,
        revokedAt: marketingConsents.revokedAt,
        scopes: marketingConsents.scopes,
      })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(isNull(books.deletedAt))
      .orderBy(desc(marketingConsents.givenAt));
    return { items: rows.map(toConsent) };
  }

  async createConsent(staffId: string, input: CreateConsent): Promise<AdminConsent> {
    const [book] = await this.db
      .select({ id: books.id })
      .from(books)
      .where(and(eq(books.id, input.bookId), isNull(books.deletedAt)));
    if (!book) throw new NotFoundException();
    const [row] = await this.db
      .insert(marketingConsents)
      .values({
        bookId: input.bookId,
        givenBy: input.givenBy,
        // Midt på dagen, så datoen er den samme i alle tidszoner.
        givenAt: new Date(`${input.givenOn}T12:00:00Z`),
        scopes: input.scopes,
        createdBy: staffId,
      })
      .returning({ id: marketingConsents.id });
    return this.consent(row!.id);
  }

  async revokeConsent(id: string): Promise<AdminConsent> {
    const [row] = await this.db
      .update(marketingConsents)
      .set({ revokedAt: new Date() })
      .where(and(eq(marketingConsents.id, id), isNull(marketingConsents.revokedAt)))
      .returning({ id: marketingConsents.id });
    if (!row) throw new NotFoundException();
    // Udgivne opslag om bogen slettes hos Meta nu, ikke først ved næste
    // timekørsel (docs/MARKETING.md).
    await this.social.add(TAKE_DOWN_POSTS, {}, { removeOnComplete: true, removeOnFail: true });
    return this.consent(id);
  }

  async searchBooks(q: string): Promise<SocialBookList> {
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const rows = await this.db
      .select({ id: books.id, title: books.title, code: books.code })
      .from(books)
      .where(and(isNull(books.deletedAt), or(ilike(books.title, pattern), ilike(books.code, pattern))))
      .orderBy(asc(books.title))
      .limit(20);
    return { items: rows };
  }

  async ideas(): Promise<AdminContentIdeaList> {
    const rows = await this.db
      .select(ideaColumns)
      .from(contentIdeas)
      .leftJoin(books, eq(books.id, contentIdeas.bookId))
      .orderBy(desc(contentIdeas.createdAt));
    return { items: rows.map(toIdea) };
  }

  async createIdea(staffId: string, input: CreateContentIdea): Promise<AdminContentIdea> {
    const [row] = await this.db
      .insert(contentIdeas)
      .values({ kind: input.kind, body: input.body, bookId: input.bookId, createdBy: staffId })
      .returning({ id: contentIdeas.id });
    return this.idea(row!.id);
  }

  async setIdeaStatus(id: string, input: SetContentIdeaStatus): Promise<AdminContentIdea> {
    const [row] = await this.db
      .update(contentIdeas)
      .set({ status: input.status })
      .where(eq(contentIdeas.id, id))
      .returning({ id: contentIdeas.id });
    if (!row) throw new NotFoundException();
    return this.idea(id);
  }

  /** Tal for de udgivne opslag i perioden: i alt, pr. format, pr. tidsrum og de bedste. */
  async results(filter: SocialResultsFilter): Promise<SocialResults> {
    const rows = await topPosts(
      this.db,
      new Date(Date.now() - filter.days * DAY_MS),
      RESULT_POSTS,
      filter.profile,
      filter.campaign,
    );
    const [visits, sales] = await Promise.all([
      this.visits.byPost(filter.days),
      postSales(this.db, rows.map((row) => row.id)),
    ]);
    const items: SocialResultPost[] = rows.map((row) => ({
      ...row,
      publishedAt: row.publishedAt!.toISOString(),
      slot: postSlotOf(row.publishedAt!),
      visits: visits ? (visits.get(row.id) ?? 0) : null,
      purchases: sales.get(row.id)?.purchases ?? 0,
      revenue: sales.get(row.id)?.revenue ?? [],
    }));
    const formats: PostMediaType[] = ['image', 'video', 'carousel'];
    return {
      days: filter.days,
      posts: items.length,
      reach: items.reduce((sum, p) => sum + p.reach, 0),
      interactions: items.reduce((sum, p) => sum + p.interactions, 0),
      visits: visits ? items.reduce((sum, p) => sum + (p.visits ?? 0), 0) : null,
      purchases: items.reduce((sum, p) => sum + p.purchases, 0),
      revenue: addMoney(items.flatMap((p) => p.revenue)),
      byFormat: formats.map((mediaType) => ({ mediaType, ...group(items.filter((p) => p.mediaType === mediaType)) })),
      bySlot: PostSlotSchema.options.map((slot) => ({ slot, ...group(items.filter((p) => p.slot === slot)) })),
      top: items.slice(0, TOP_POSTS),
    };
  }

  async campaigns(): Promise<AdminCampaignList> {
    const rows = await this.db.select(campaignColumns).from(socialCampaigns).orderBy(desc(socialCampaigns.startsOn));
    const stats = await this.campaignStats();
    return { items: rows.map((row) => ({ ...row, stats: stats(row.id) })) };
  }

  async createCampaign(staffId: string, input: CreateCampaign): Promise<AdminCampaign> {
    const [row] = await this.db
      .insert(socialCampaigns)
      .values({ ...input, createdBy: staffId })
      .returning(campaignColumns);
    return { ...row!, stats: (await this.campaignStats())(row!.id) };
  }

  async updateCampaign(id: string, input: CreateCampaign): Promise<AdminCampaign> {
    const [row] = await this.db
      .update(socialCampaigns)
      .set(input)
      .where(eq(socialCampaigns.id, id))
      .returning(campaignColumns);
    if (!row) throw new NotFoundException();
    return { ...row, stats: (await this.campaignStats())(id) };
  }

  /**
   * Tal pr. kampagne: godkendte og udgivne opslag, og interaktioner og
   * rækkevidde for de udgivne med tal (samme regel som Resultater, topPosts).
   */
  private async campaignStats(): Promise<(id: string) => AdminCampaign['stats']> {
    const counts = await this.db
      .select({
        campaignId: posts.campaignId,
        planned: sql<number>`count(*) filter (where ${posts.status} in ('approved', 'published'))`.mapWith(Number),
        published: sql<number>`count(*) filter (where ${posts.status} = 'published')`.mapWith(Number),
      })
      .from(posts)
      .where(isNotNull(posts.campaignId))
      .groupBy(posts.campaignId);
    const metrics = await topPosts(this.db, new Date(0), ALL_POSTS);
    return (id) => {
      const mine = metrics.filter((p) => p.campaignId === id);
      const count = counts.find((c) => c.campaignId === id);
      return {
        planned: count?.planned ?? 0,
        published: count?.published ?? 0,
        interactions: mine.reduce((sum, p) => sum + p.interactions, 0),
        reach: mine.reduce((sum, p) => sum + p.reach, 0),
      };
    };
  }

  // En kampagne er vores egen tekst. Udkast, der allerede er lavet ud fra den, bliver.
  async deleteCampaign(id: string): Promise<void> {
    const [row] = await this.db
      .delete(socialCampaigns)
      .where(eq(socialCampaigns.id, id))
      .returning({ id: socialCampaigns.id });
    if (!row) throw new NotFoundException();
  }

  /** Om bogen har et aktivt samtykke til bogens tekst, og bogen ikke er slettet. */
  private async hasConsent(bookId: string): Promise<boolean> {
    const [consent] = await this.db
      .select({ id: marketingConsents.id })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(and(eq(marketingConsents.bookId, bookId), activeBookTextConsent))
      .limit(1);
    return Boolean(consent);
  }

  // Samtykket skal være registreret, før bogen bruges i et opslag. Workeren
  // tjekker igen ved udgivelsen, hvis det trækkes tilbage imellem.
  private async checkConsent(input: SavePost): Promise<void> {
    if (input.mediaType === 'carousel' && !input.carouselUrls) throw new BadRequestException('A carousel needs slides');
    await this.checkBookConsent(input.bookId);
  }

  private async checkBookConsent(bookId: string | null): Promise<void> {
    if (bookId && !(await this.hasConsent(bookId))) {
      throw new ConflictException('Bogen har intet aktivt samtykke');
    }
  }

  private values(input: SavePost) {
    return {
      status: input.status,
      scheduledAt: new Date(input.scheduledAt),
      platforms: input.platforms,
      caption: input.caption,
      mediaUrl: input.mediaUrl,
      mediaType: input.mediaType,
      carouselUrls: input.mediaType === 'carousel' ? input.carouselUrls : null,
      bookId: input.bookId,
      linkUrl: input.linkUrl,
      campaignId: input.campaignId,
    };
  }

  private async get(id: string): Promise<AdminPost> {
    const [row] = await this.db
      .select(postColumns)
      .from(posts)
      .leftJoin(books, eq(books.id, posts.bookId))
      .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
      .where(eq(posts.id, id));
    if (!row) throw new NotFoundException();
    return toPost(row);
  }

  private async idea(id: string): Promise<AdminContentIdea> {
    const [row] = await this.db
      .select(ideaColumns)
      .from(contentIdeas)
      .leftJoin(books, eq(books.id, contentIdeas.bookId))
      .where(eq(contentIdeas.id, id));
    if (!row) throw new NotFoundException();
    return toIdea(row);
  }

  private async consent(id: string): Promise<AdminConsent> {
    const [row] = await this.db
      .select({
        id: marketingConsents.id,
        bookId: marketingConsents.bookId,
        bookTitle: books.title,
        givenBy: marketingConsents.givenBy,
        givenAt: marketingConsents.givenAt,
        revokedAt: marketingConsents.revokedAt,
        scopes: marketingConsents.scopes,
      })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(eq(marketingConsents.id, id));
    if (!row) throw new NotFoundException();
    return toConsent(row);
  }
}

// Skifter man selv grafikken, hører AI'ens grafik med originalfotoet ikke
// længere til, og "Brug originalfoto" må ikke lægge den over det nye billede.
function keepUnedited(mediaUrl: string) {
  return sql<string | null>`case when ${posts.mediaUrl} = ${mediaUrl} then ${posts.uneditedMediaUrl} end`;
}

function toConsent(row: {
  id: string;
  bookId: string;
  bookTitle: string;
  givenBy: string;
  givenAt: Date;
  revokedAt: Date | null;
  scopes: AdminConsent['scopes'];
}): AdminConsent {
  return { ...row, givenAt: row.givenAt.toISOString(), revokedAt: row.revokedAt?.toISOString() ?? null };
}
