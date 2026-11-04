import { DEV_HTTPS_PORT, isLocalDevHost, onHost } from '@storvify/shared';
import { headers } from 'next/headers';
import { ENV } from 'varlock/env';

/**
 * Appens adresse til landingens links. I dev følger den hosten, landingen er
 * åbnet på: localhost får appen på http, og maskinens IP (en telefon) får
 * appens https-server, så mikrofonen virker. I prod læses headers ikke, så
 * siden ikke bliver dynamisk.
 */
export async function appUrl(): Promise<string> {
  if (process.env.NODE_ENV !== 'development') return ENV.APP_URL;
  const host = (await headers()).get('host')?.split(':')[0];
  if (!host || !isLocalDevHost(host)) return ENV.APP_URL;
  if (host === 'localhost' || host === '127.0.0.1') return onHost(ENV.APP_URL, host);
  return `https://${host}:${DEV_HTTPS_PORT}`;
}
