import { FOLLOW_UP_DEFAULTS, type FollowUpThresholds } from '@storvify/shared';
import { desc } from 'drizzle-orm';
import type { Db } from './client';
import { followUpThresholds } from './schema';

/**
 * Jevs gældende grænser for opfølgende spørgsmål: de senest gemte fra admin
 * (#104), ellers kodens standard. Bruges af workeren, når den sorterer fra,
 * og af api'en i admin.
 */
export async function loadFollowUpThresholds(db: Db): Promise<FollowUpThresholds> {
  const [row] = await db
    .select({
      told: followUpThresholds.told,
      assumes: followUpThresholds.assumes,
      hard: followUpThresholds.hard,
    })
    .from(followUpThresholds)
    .orderBy(desc(followUpThresholds.createdAt))
    .limit(1);
  return row ?? FOLLOW_UP_DEFAULTS;
}
