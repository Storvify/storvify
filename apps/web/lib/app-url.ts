import { isLocalDevHost, onHost, type Locale } from '@storvify/shared';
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
 * åbnet på (localhost eller maskinens IP), på APP_URL's port: 5173 med pnpm
 * dev, appens https-server (5443) med pnpm dev:phone.
 */
export async function appUrl(): Promise<string> {
  const host = await devHost();
  return host ? onHost(ENV.APP_URL, host) : ENV.APP_URL;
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
    account: link(appPaths.account),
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
