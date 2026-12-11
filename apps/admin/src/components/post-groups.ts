import type { AdminPost, PostProfile } from '@storvify/shared';

// 'da' < 'en', så den danske udgave kommer først.
const byProfile = (a: AdminPost, b: AdminPost) => a.profile.localeCompare(b.profile);

/** Alle udgaver i postens gruppe, dansk først. Uden gruppe kun posten selv. */
export function siblingsOf(items: AdminPost[], post: AdminPost): AdminPost[] {
  if (!post.groupId) return [post];
  return items.filter((item) => item.groupId === post.groupId).sort(byProfile);
}

/**
 * Én række pr. opslag: den første udgave (dansk, hvis den findes) står for
 * gruppen i kalenderen og ugen. Rækkefølgen bevares.
 */
export function groupPosts(items: AdminPost[]): AdminPost[] {
  return items.filter((post) => siblingsOf(items, post)[0]!.id === post.id);
}

/** Profilerne pr. opslag i groupPosts, til mærkerne DA og EN. */
export function profilesOf(items: AdminPost[]): Map<string, PostProfile[]> {
  return new Map(groupPosts(items).map((post) => [post.id, siblingsOf(items, post).map((p) => p.profile)]));
}
