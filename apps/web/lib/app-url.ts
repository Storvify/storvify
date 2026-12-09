import { DEV_HTTPS_PORT, isLocalDevHost, onHost, type Locale } from '@storvify/shared';
import { headers } from 'next/headers';
import { ENV } from 'varlock/env';
import { appPaths } from '@/lib/app-paths';
import { siteUrl } from '@/lib/content';

/**
 * Hosten, landingen er åbnet på, når det er en lokal dev-host. I prod læses
 * headers ikke, så siden ikke bliver dynamisk.
 */
async function devHost(): Promise<string | undefined> {
  if (process.env.NODE_ENV !== 'development') return undefined;
  const host = (await headers()).get('host')?.split(':')[0];
  return host && isLocalDevHost(host) ? host : undefined;
}

/**
 * Appens adresse til landingens links. I dev følger den hosten, landingen er
 * åbnet på: localhost får appen på http, og maskinens IP (en telefon) får
 * appens https-server, så mikrofonen virker.
 */
export async function appUrl(): Promise<string> {
  const host = await devHost();
  if (!host) return ENV.APP_URL;
  if (host === 'localhost' || host === '127.0.0.1') return onHost(ENV.APP_URL, host);
  return `https://${host}:${DEV_HTTPS_PORT}`;
}

/**
 * Links til appen. Appen kender ikke landingens domæne, så sproget sendes med.
 */
export async function appLinks(locale: Locale) {
  const app = await appUrl();
  const link = (path: string) => `${app}${path}?lang=${locale}`;
  return {
    home: link(appPaths.home),
    login: link(appPaths.login),
    signup: link(appPaths.signup),
    gifts: link(appPaths.gifts),
  };
}

/**
 * Landingens egne adresser til links. pnpm dev sætter WEB_URL_* til maskinens
 * IP, så i dev flyttes de over på hosten, siden er åbnet på. Ellers ender man
 * på IP'en, når man klikker rundt fra localhost.
 */
export async function siteUrls(): Promise<Record<Locale, string>> {
  const host = await devHost();
  if (!host) return siteUrl;
  return { da: onHost(siteUrl.da, host), en: onHost(siteUrl.en, host) };
}
