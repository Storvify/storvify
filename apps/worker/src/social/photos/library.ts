import { posts, stockPhotos, type Db } from '@storvify/db';
import { PHOTO_REUSE_DAYS, type LibraryPhoto } from '@storvify/shared';
import { and, eq, gte, isNotNull, notInArray } from 'drizzle-orm';
import { socialMediaUrl } from '../media-files';

/**
 * Fotos, ugens udkast må vælge: klar, og ikke brugt af et opslag de sidste
 * PHOTO_REUSE_DAYS dage, så de samme fotos ikke går igen.
 */
export async function libraryPhotos(db: Db): Promise<(LibraryPhoto & { description: string; isPremium: boolean })[]> {
  const since = new Date(Date.now() - PHOTO_REUSE_DAYS * 86_400_000);
  const recent = db
    .selectDistinct({ id: posts.photoId })
    .from(posts)
    .where(and(isNotNull(posts.photoId), gte(posts.scheduledAt, since)));
  const rows = await db
    .select({
      id: stockPhotos.id,
      path: stockPhotos.path,
      hasPeople: stockPhotos.hasPeople,
      description: stockPhotos.description,
      isPremium: stockPhotos.isPremium,
    })
    .from(stockPhotos)
    .where(and(eq(stockPhotos.status, 'ready'), notInArray(stockPhotos.id, recent)));
  return rows.map((r) => ({
    id: r.id,
    url: socialMediaUrl(r.path),
    hasPeople: r.hasPeople,
    description: r.description,
    isPremium: r.isPremium,
  }));
}
