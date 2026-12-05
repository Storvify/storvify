import { topPosts, type Db } from '@storvify/db';

/** De sidste 4 ugers bedste opslag som tekst til prompten, så Claude bygger videre på det, der virker. */
export async function bestPosts(db: Db): Promise<string> {
  const rows = await topPosts(db, new Date(Date.now() - 28 * 24 * 60 * 60 * 1000), 5);
  return rows
    .map((r) => `- (${r.mediaType}, ${r.interactions} interaktioner, rækkevidde ${r.reach}) ${r.caption.replace(/\s+/g, ' ').slice(0, 200)}`)
    .join('\n');
}
