import { Injectable } from '@nestjs/common';
import { landingHosts, posthogQuery } from './posthog';

interface VisitorCount {
  total: number;
  previous: number;
}

// PostHogs query-API tillader få kald i timen, og admin henter overblikket
// igen, hver gang fanen får fokus. Tallene genbruges derfor i 10 minutter.
const CACHE_MS = 10 * 60 * 1000;

/**
 * Besøgende på landingen fra PostHog (EU), seneste 30 dage og de 30 før.
 * Landingen måler uden cookies, så PostHog kender en besøgende på et dagligt
 * hash: samme person tæller én gang pr. dag, den kommer (docs/DEPLOYMENT.md,
 * "PostHog"). Nøglen er en personlig API-nøgle med kun query:read.
 */
@Injectable()
export class VisitorsService {
  private cached: { at: number; value: VisitorCount } | null = null;

  /** Null, hvis PostHog ikke svarede. Admin viser så en streg. */
  async count(): Promise<VisitorCount | null> {
    if (this.cached && Date.now() - this.cached.at < CACHE_MS) return this.cached.value;

    const query = `
      select
        count(distinct if(timestamp >= now() - interval 30 day, distinct_id, null)),
        count(distinct if(timestamp < now() - interval 30 day, distinct_id, null))
      from events
      where event = '$pageview'
        and timestamp >= now() - interval 60 day
        and properties.$host in (${landingHosts().map((host) => `'${host}'`).join(', ')})`;

    const results = await posthogQuery<[number, number]>(query);
    if (!results) return null;
    const [total = 0, previous = 0] = results[0] ?? [];
    const value = { total, previous };
    this.cached = { at: Date.now(), value };
    return value;
  }
}
