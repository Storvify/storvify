import { brandAssets, type Db } from '@storvify/db';
import type { BrandAsset } from '@storvify/shared';
import { asc, eq } from 'drizzle-orm';
import { socialMediaUrl } from '../media-files';

/** Logoer og elementer, grafikken må bruge: kun dem med status ready. */
export async function brandLibrary(db: Db): Promise<BrandAsset[]> {
  const rows = await db.select().from(brandAssets).where(eq(brandAssets.status, 'ready')).orderBy(asc(brandAssets.createdAt));
  return rows.map((r) => ({
    id: r.id,
    url: socialMediaUrl(r.path),
    kind: r.kind,
    background: r.background,
    placement: r.placement,
    description: r.description,
  }));
}
