import { useAdminPosts } from '@storvify/api-client';
import type { AdminPost } from '@storvify/shared';
import { useMemo } from 'react';
import { groupPosts } from '../components/post-groups';
import { localDay, mondayOf } from './dates';

/**
 * Opslagene i denne og næste uge. Denne uge og Overblik viser dem, og menuen
 * tæller udkastene; samme forespørgsel, så de deler svaret.
 */
export function useWeekPosts() {
  const today = localDay(new Date());
  const monday = useMemo(() => mondayOf(new Date(`${today}T12:00:00`)), [today]);
  const end = useMemo(() => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + 14);
    return date;
  }, [monday]);
  const list = useAdminPosts({ from: monday.toISOString(), to: end.toISOString() });
  return { monday, list };
}

/** Udkast, der venter på godkendelse: ét pr. opslag (begge udgaver godkendes sammen), og kun dem, der ikke er gået. */
export function draftsToApprove(items: AdminPost[], now: Date): AdminPost[] {
  return groupPosts(items).filter(
    (post) => post.status === 'draft' && new Date(post.scheduledAt) >= now,
  );
}
