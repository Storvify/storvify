import * as Sentry from '@sentry/react-native';
import { SENTRY_OPTIONS } from '@storvify/shared';
import { ENV } from 'varlock/env';

// Kun fejl og crashes, kun i release-builds (docs/DEPLOYMENT.md, "Sentry").
// Sessioner til release health er slået fra, så der kun sendes fejl.
Sentry.init({
  ...SENTRY_OPTIONS,
  dsn: ENV.SENTRY_DSN_MOBILE,
  enabled: !__DEV__,
  enableAutoSessionTracking: false,
});

export { Sentry };
