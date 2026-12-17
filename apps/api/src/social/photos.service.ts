import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { books, posts, socialCampaigns, stockPhotos, type Db } from '@storvify/db';
import {
  DESCRIBE_PHOTO,
  QUEUES,
  STOCK_PHOTO_PREFIX,
  type AdminPost,
  type AdminStockPhoto,
  type AdminStockPhotoList,
  type CreateStockPhoto,
  type ReorderLibrary,
  type RequestPhotoUpload,
  type SocialUpload,
  type UpdateStockPhoto,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { SocialStorage } from './social-storage';
import { postColumns, toPost } from './social.service';

/**
 * Fotobiblioteket i admin (stock_photos) og "Brug originalfoto" på et opslag.
 * Api'en laver ingen AI-kald: workeren beskriver et nyt foto (DESCRIBE_PHOTO).
 */
@Injectable()
export class PhotosService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly storage: SocialStorage,
    @InjectQueue(QUEUES.social) private readonly social: Queue,
  ) {}

  async list(): Promise<AdminStockPhotoList> {
    const rows = await this.db
      .select()
      .from(stockPhotos)
      .orderBy(asc(stockPhotos.position), desc(stockPhotos.createdAt));
    const used = await this.usedIds(rows.map((r) => r.id));
    return { items: rows.map((row) => this.toPhoto(row, used.has(row.id))) };
  }

  // Kroppen (RequestPhotoUpload) har kun en fast filtype i dag; stien er altid .jpg.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async requestUpload(_input: RequestPhotoUpload): Promise<SocialUpload> {
    const path = `${STOCK_PHOTO_PREFIX}${randomUUID()}.jpg`;
    const { token, publicUrl } = await this.storage.signedUpload(path);
    return { path, token, publicUrl, mediaType: 'image' };
  }

  async create(staffId: string, input: CreateStockPhoto): Promise<AdminStockPhoto> {
    const [row] = await this.db
      .insert(stockPhotos)
      // Valgt ved upload; ellers er et købt foto fra iStock premium fra start.
      .values({
        path: input.path,
        source: input.source,
        sourceUrl: input.sourceUrl,
        isPremium: input.isPremium ?? input.source === 'istock',
        createdBy: staffId,
      })
      .returning();
    await this.social.add(
      DESCRIBE_PHOTO,
      { photoId: row!.id },
      { removeOnComplete: true, attempts: 3 },
    );
    return this.toPhoto(row!, false);
  }

  async update(id: string, input: UpdateStockPhoto): Promise<AdminStockPhoto> {
    const [row] = await this.db
      .update(stockPhotos)
      .set(input)
      .where(eq(stockPhotos.id, id))
      .returning();
    if (!row) throw new NotFoundException();
    return this.toPhoto(row, (await this.usedIds([id])).has(id));
  }

  // Sætter rækkefølgen efter træk og slip. Fotos, der ikke er med, rykker ikke.
  async reorder({ ids }: ReorderLibrary): Promise<void> {
    await this.db
      .update(stockPhotos)
      .set({ position: sql`array_position(array[${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )}]::uuid[], ${stockPhotos.id})` })
      .where(inArray(stockPhotos.id, ids));
  }

  // Et foto, et opslag bruger, arkiveres i stedet, så grafikken kan spores.
  async remove(id: string): Promise<void> {
    if ((await this.usedIds([id])).has(id))
      throw new ConflictException('Fotoet bruges af et opslag');
    const [row] = await this.db.delete(stockPhotos).where(eq(stockPhotos.id, id)).returning();
    if (!row) throw new NotFoundException();
    await this.storage.remove(row.path);
  }

  /**
   * Bytter grafikken med den med originalfotoet (og tilbage). Kun før
   * udgivelsen. Begge sprogudgaver bruger samme foto, så gruppen skifter med.
   */
  async swap(postId: string): Promise<AdminPost> {
    const swappable = and(ne(posts.status, 'published'), isNotNull(posts.uneditedMediaUrl));
    const [post] = await this.db
      .select()
      .from(posts)
      .where(and(eq(posts.id, postId), swappable));
    if (!post) throw new NotFoundException();
    const group = post.groupId
      ? await this.db
          .select()
          .from(posts)
          .where(and(eq(posts.groupId, post.groupId), swappable))
      : [post];
    for (const row of group) {
      const other = row.uneditedMediaUrl!;
      // En carousel har fotoet på første slide.
      const carouselUrls = row.carouselUrls ? [other, ...row.carouselUrls.slice(1)] : null;
      await this.db
        .update(posts)
        .set({ mediaUrl: other, uneditedMediaUrl: row.mediaUrl, carouselUrls })
        .where(and(eq(posts.id, row.id), ne(posts.status, 'published')));
    }
    const [row] = await this.db
      .select(postColumns)
      .from(posts)
      .leftJoin(books, eq(books.id, posts.bookId))
      .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
      .where(eq(posts.id, postId));
    return toPost(row!);
  }

  private async usedIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ id: posts.photoId })
      .from(posts)
      .where(inArray(posts.photoId, ids));
    return new Set(rows.map((r) => r.id!));
  }

  private toPhoto(row: typeof stockPhotos.$inferSelect, inUse: boolean): AdminStockPhoto {
    return {
      id: row.id,
      url: this.storage.publicUrl(row.path),
      description: row.description,
      hasPeople: row.hasPeople,
      isPremium: row.isPremium,
      source: row.source,
      sourceUrl: row.sourceUrl,
      status: row.status,
      inUse,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
