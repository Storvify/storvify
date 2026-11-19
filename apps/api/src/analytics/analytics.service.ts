import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { profiles, type Db } from '@storvify/db';
import { eq } from 'drizzle-orm';
import type { PostHog } from 'posthog-node';
import { DB } from '../db/db.module';

export const POSTHOG = Symbol('POSTHOG');

// Det, servicen bruger af PostHog. Null uden for produktion.
export type PostHogClient = Pick<PostHog, 'capture' | 'shutdown'> | null;

/**
 * Hændelser til PostHog (EU) fra api'en. Sendes kun for brugere med samtykke 3
 * (docs/DOMAIN.md, "Samtykke"), og brugeren kendes kun på profil-id. Send
 * aldrig noget af det, brugeren fortæller, med som egenskab.
 */
@Injectable()
export class AnalyticsService implements OnApplicationShutdown {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(POSTHOG) private readonly client: PostHogClient,
  ) {}

  async capture(userId: string, event: string, properties: Record<string, string>) {
    if (!this.client) return;
    const [profile] = await this.db
      .select({ consentAt: profiles.analyticsConsentAt })
      .from(profiles)
      .where(eq(profiles.id, userId));
    if (!profile?.consentAt) return;
    this.client.capture({ distinctId: userId, event, properties });
  }

  // Sender det, der ligger i kø, før api'en lukker.
  async onApplicationShutdown() {
    await this.client?.shutdown();
  }
}
