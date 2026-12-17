import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { brandAssets, type Db } from '@storvify/db';
import {
  BRAND_ASSET_PREFIX,
  type AdminBrandAsset,
  type AdminBrandAssetList,
  type CreateBrandAsset,
  type ReorderLibrary,
  type RequestBrandUpload,
  type SocialUpload,
  type UpdateBrandAsset,
} from '@storvify/shared';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { SocialStorage } from './social-storage';

/**
 * Logoer og grafiske elementer i biblioteket (brand_assets). Admin uploader
 * direkte til Storage med en signeret URL; den, der uploader, skriver
 * beskrivelsen, så der er ingen AI-kald.
 */
@Injectable()
export class BrandAssetsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly storage: SocialStorage,
  ) {}

  async list(): Promise<AdminBrandAssetList> {
    const rows = await this.db
      .select()
      .from(brandAssets)
      .orderBy(asc(brandAssets.position), desc(brandAssets.createdAt));
    return { items: rows.map((row) => this.toAsset(row)) };
  }

  async requestUpload(input: RequestBrandUpload): Promise<SocialUpload> {
    const ext = input.mimeType === 'image/png' ? 'png' : 'svg';
    const path = `${BRAND_ASSET_PREFIX}${randomUUID()}.${ext}`;
    const { token, publicUrl } = await this.storage.signedUpload(path);
    return { path, token, publicUrl, mediaType: 'image' };
  }

  async create(staffId: string, input: CreateBrandAsset): Promise<AdminBrandAsset> {
    const [row] = await this.db
      .insert(brandAssets)
      .values({ ...input, createdBy: staffId })
      .returning();
    return this.toAsset(row!);
  }

  async update(id: string, input: UpdateBrandAsset): Promise<AdminBrandAsset> {
    const [current] = await this.db.select().from(brandAssets).where(eq(brandAssets.id, id));
    if (!current) throw new NotFoundException();
    // Et logo har ingen placering; et element skal have en.
    if ((current.kind === 'logo') !== (input.placement === null)) throw new BadRequestException('Forkert placering');
    const [row] = await this.db.update(brandAssets).set(input).where(eq(brandAssets.id, id)).returning();
    return this.toAsset(row!);
  }

  // Sætter rækkefølgen efter træk og slip. Filer, der ikke er med, rykker ikke.
  async reorder({ ids }: ReorderLibrary): Promise<void> {
    await this.db
      .update(brandAssets)
      .set({ position: sql`array_position(array[${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )}]::uuid[], ${brandAssets.id})` })
      .where(inArray(brandAssets.id, ids));
  }

  private toAsset(row: typeof brandAssets.$inferSelect): AdminBrandAsset {
    return {
      id: row.id,
      kind: row.kind,
      url: this.storage.publicUrl(row.path),
      description: row.description,
      background: row.background,
      placement: row.placement,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
