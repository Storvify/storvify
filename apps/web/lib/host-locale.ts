import type { Locale } from '@storvify/shared';

// storvify.com er engelsk, alt andet (storvify.dk, localhost) er dansk.
export function localeFromHost(host: string): Locale {
  return host.endsWith('storvify.com') ? 'en' : 'da';
}
