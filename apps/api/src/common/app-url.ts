import { isLocalDevHost } from '@storvify/shared';
import { ENV } from 'varlock/env';

/** Api'en kører kun på http i dev. I prod er alt https. */
export const isDev = new URL(ENV.API_URL).protocol === 'http:';

/**
 * Appens adresse til links, brugeren sendes tilbage til (fx fra Stripe). I dev
 * åbnes appen både på localhost og på maskinens IP, og pnpm dev sætter APP_URL
 * til IP'en. Derfor bruges den origin, kaldet kom fra, når den er lokal, så
 * brugeren lander samme sted, som de kom fra. I prod gælder kun APP_URL.
 */
export function appUrlFor(origin: string | undefined): string {
  if (!isDev || !origin) return ENV.APP_URL;
  const url = URL.canParse(origin) ? new URL(origin) : null;
  return url && isLocalDevHost(url.hostname) ? url.origin : ENV.APP_URL;
}
