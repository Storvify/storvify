import * as Sentry from '@sentry/react';
import { SENTRY_OPTIONS } from '@storvify/shared';
import { ENV } from 'varlock/env';

// SDK'en er bundlet, så intet script hentes udefra. Kun fejl og stacktraces,
// kun i produktion (docs/DEPLOYMENT.md, "Sentry").
Sentry.init({
  ...SENTRY_OPTIONS,
  dsn: ENV.SENTRY_DSN_APP,
  enabled: import.meta.env.PROD,
});
