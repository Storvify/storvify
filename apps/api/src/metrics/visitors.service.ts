import { Injectable, Logger } from '@nestjs/common';
import { ENV } from 'varlock/env';

export interface VisitorCount {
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
  private readonly logger = new Logger(VisitorsService.name);
  private cached: { at: number; value: VisitorCount } | null = null;

  /** Null, hvis PostHog ikke svarede. Admin viser så en streg. */
  async count(): Promise<VisitorCount | null> {
    if (this.cached && Date.now() - this.cached.at < CACHE_MS) return this.cached.value;

    // Kun landingens to domæner, ikke appen, som også sender sidevisninger.
    const hosts = [ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => `'${new URL(url).host}'`).join(', ');
    const query = `
      select
        count(distinct if(timestamp >= now() - interval 30 day, distinct_id, null)),
        count(distinct if(timestamp < now() - interval 30 day, distinct_id, null))
      from events
      where event = '$pageview'
        and timestamp >= now() - interval 60 day
        and properties.$host in (${hosts})`;

    // Ingest-hosten (eu.i.posthog.com) tager kun imod hændelser; API'et ligger
    // på eu.posthog.com.
    const apiHost = ENV.POSTHOG_HOST.replace('.i.posthog.com', '.posthog.com');
    try {
      const res = await fetch(`${apiHost}/api/projects/@current/query/`, {
        method: 'POST',
        headers: { authorization: `Bearer ${ENV.POSTHOG_PERSONAL_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
      });
      if (!res.ok) {
        this.logger.error(`PostHog svarede ${res.status}`);
        return null;
      }
      const { results } = (await res.json()) as { results: [number, number][] };
      const [total = 0, previous = 0] = results[0] ?? [];
      const value = { total, previous };
      this.cached = { at: Date.now(), value };
      return value;
    } catch (error) {
      this.logger.error(`PostHog kunne ikke nås: ${(error as Error).name}`);
      return null;
    }
  }
}
