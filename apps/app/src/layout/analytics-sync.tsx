import { useProfile } from '@storvify/api-client';
import { useEffect } from 'react';
import { useLocation, useMatches } from 'react-router';
import { startAnalytics, stopAnalytics, trackPageview } from '../lib/analytics';

// Analysen kører kun, mens brugeren er logget ind og har sagt ja (samtykke 3).
// Et nej i Indstillinger eller et logud stopper den med det samme.
export function AnalyticsSync({ userId }: { userId: string }) {
  const { data: profile } = useProfile(userId);
  const consent = profile?.analyticsConsent ?? false;
  const { pathname } = useLocation();
  const params = useMatches().at(-1)?.params ?? {};

  useEffect(() => {
    if (!consent) return;
    startAnalytics(userId);
    return stopAnalytics;
  }, [userId, consent]);

  // Siden sendes som rutens mønster: et segment, der er en parameter (bogens
  // kode, et id), bliver til :navnet.
  useEffect(() => {
    if (!consent) return;
    const names = new Map(Object.entries(params).map(([name, value]) => [value, `:${name}`]));
    trackPageview(pathname.split('/').map((segment) => names.get(segment) ?? segment).join('/'));
    // params følger af pathname.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, consent]);

  return null;
}
