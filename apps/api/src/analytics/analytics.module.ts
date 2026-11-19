import { Global, Module } from '@nestjs/common';
import { PostHog } from 'posthog-node';
import { ENV } from 'varlock/env';
import { AnalyticsService, POSTHOG } from './analytics.service';

// Kun produktion sender til PostHog, som Sentry (docs/DEPLOYMENT.md, "PostHog").
@Global()
@Module({
  providers: [
    {
      provide: POSTHOG,
      useFactory: () =>
        process.env.NODE_ENV === 'production'
          ? new PostHog(ENV.POSTHOG_KEY, { host: ENV.POSTHOG_HOST })
          : null,
    },
    AnalyticsService,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
