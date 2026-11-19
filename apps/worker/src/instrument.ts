// Sentry skal startes, før Nest og resten importeres (docs/DEPLOYMENT.md, "Sentry").
import * as Sentry from '@sentry/nestjs';
import { SENTRY_OPTIONS } from '@storvify/shared';
import { ENV } from 'varlock/env';

Sentry.init({
  ...SENTRY_OPTIONS,
  dsn: ENV.SENTRY_DSN_WORKER,
  // Kun i produktion (NODE_ENV sættes i Dockerfilen), så dev ikke larmer.
  enabled: process.env.NODE_ENV === 'production',
});
