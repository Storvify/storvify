import { Injectable } from '@nestjs/common';
import { postVisits } from '@storvify/shared';
import { fromPostHog, landingHosts } from '../metrics/posthog';

// Som besøgende i overblikket: PostHogs query-API tillader få kald i timen.
const CACHE_MS = 10 * 60 * 1000;

/** Besøg pr. opslag til Resultater (postVisits i @storvify/shared), cachet i 10 minutter. */
@Injectable()
export class PostVisitsService {
  private readonly cached = new Map<number, { at: number; value: Map<string, number> }>();

  /** Besøg pr. opslags-id, eller null, hvis PostHog ikke svarede. */
  async byPost(days: number): Promise<Map<string, number> | null> {
    const hit = this.cached.get(days);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
    const value = await fromPostHog((api) => postVisits(api, landingHosts(), days));
    if (value) this.cached.set(days, { at: Date.now(), value });
    return value;
  }
}
