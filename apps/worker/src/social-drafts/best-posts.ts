import { postSales, topPosts, type Db } from '@storvify/db';
import { postVisits } from '@storvify/shared';
import { ENV } from 'varlock/env';

const DAYS = 28;

/**
 * De sidste 4 ugers bedste opslag som tekst til prompten, så Claude bygger
 * videre på det, der virker: interaktioner, besøg på landingen (PostHog) og
 * køb fra nye kunder, der kom fra opslaget. Svarer PostHog ikke, er besøg
 * bare ikke med.
 */
export async function bestPosts(db: Db): Promise<string> {
  const rows = await topPosts(db, new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000), 5);
  const hosts = [ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => new URL(url).host);
  const [visits, sales] = await Promise.all([
    postVisits({ host: ENV.POSTHOG_HOST, key: ENV.POSTHOG_PERSONAL_API_KEY }, hosts, DAYS).catch(() => null),
    postSales(db, rows.map((r) => r.id)),
  ]);
  return rows
    .map((r) => {
      const numbers = [
        `${r.interactions} interaktioner`,
        `rækkevidde ${r.reach}`,
        visits && `${visits.get(r.id) ?? 0} besøg på hjemmesiden`,
        `${sales.get(r.id)?.purchases ?? 0} køb`,
      ];
      return `- (${r.mediaType}, ${numbers.filter(Boolean).join(', ')}) ${r.caption.replace(/\s+/g, ' ').slice(0, 200)}`;
    })
    .join('\n');
}
