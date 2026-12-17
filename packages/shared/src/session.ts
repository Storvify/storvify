import { z } from 'zod';
import type { Translate } from './app-text';

export const DeviceKindSchema = z.enum(['phone', 'tablet', 'computer']);
export type DeviceKind = z.infer<typeof DeviceKindSchema>;

/**
 * En enhed, brugeren er logget ind på: Supabases sessioner (auth.sessions)
 * samlet pr. browser, styresystem og type, så hvert login ikke står for sig.
 */
export const DeviceSessionSchema = z.object({
  // En af enhedens sessioner. Log ud med den logger hele enheden ud.
  id: z.uuid(),
  /** Den enhed, der spørger. Den logges ud med Log ud, ikke herfra. */
  current: z.boolean(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  kind: DeviceKindSchema.nullable(),
  lastActiveAt: z.iso.datetime({ offset: true }),
});
export type DeviceSession = z.infer<typeof DeviceSessionSchema>;

export type Device = Pick<DeviceSession, 'browser' | 'os' | 'kind'>;

// Rækkefølgen tæller: Edge og Samsung skriver også "Chrome", og Chrome skriver
// også "Safari".
const browsers: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

/** Browser, styresystem og type ud fra en user-agent. Ukendt bliver null. */
export function parseUserAgent(userAgent: string | null): Device {
  if (!userAgent) return { browser: null, os: null, kind: null };
  const browser = browsers.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;

  if (/iPad/.test(userAgent)) return { browser, os: 'iPadOS', kind: 'tablet' };
  if (/iPhone|iPod/.test(userAgent)) return { browser, os: 'iOS', kind: 'phone' };
  if (/Android/.test(userAgent)) {
    return { browser, os: 'Android', kind: /Mobile/.test(userAgent) ? 'phone' : 'tablet' };
  }
  if (/Windows/.test(userAgent)) return { browser, os: 'Windows', kind: 'computer' };
  if (/Macintosh|Mac OS X/.test(userAgent)) return { browser, os: 'macOS', kind: 'computer' };
  if (/CrOS/.test(userAgent)) return { browser, os: 'ChromeOS', kind: 'computer' };
  if (/Linux/.test(userAgent)) return { browser, os: 'Linux', kind: 'computer' };
  return { browser, os: null, kind: null };
}

/** Enhedens navn i indstillinger, fx "Safari på iOS". */
export function deviceName(session: DeviceSession, t: Translate): string {
  if (session.browser && session.os) return t('settings.deviceOn', { browser: session.browser, os: session.os });
  return session.browser ?? session.os ?? t('settings.unknownDevice');
}
