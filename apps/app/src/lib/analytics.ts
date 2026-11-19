import posthog, { type CaptureResult } from 'posthog-js';
// Web vitals bundles med, så PostHog ikke henter et script udefra.
import 'posthog-js/dist/web-vitals';
import { ENV } from 'varlock/env';

// Analyse med PostHog (EU), kun efter samtykke 3 og kun i produktion
// (docs/DOMAIN.md, "Samtykke"; docs/DEPLOYMENT.md, "PostHog"): sidevisninger,
// klik (autocapture) med al tekst og alle attributter maskeret, heatmaps og
// web vitals. Ingen sessionsoptagelse og ingen scripts hentet udefra. Adresser
// sendes som rutens mønster (/book/:code), så koder og tokens ikke kommer med.

let started = false;
// Den aktuelle side som rutens mønster. Sættes af AnalyticsSync.
let currentPath = '/';

// Erstatter alle adresser på appen med mønsteret, også som nøgler (heatmaps
// grupperer pr. adresse) og dybt i egenskaberne (web vitals), og fjerner
// henvisninger og pathnames.
function clean(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.startsWith(location.origin) ? `${location.origin}${currentPath}` : value;
  }
  if (Array.isArray(value)) return value.map(clean);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key.includes('referr')) continue;
    out[clean(key) as string] = key.endsWith('pathname') ? currentPath : clean(inner);
  }
  return out;
}

function sanitize(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  return { ...event, ...(clean({ properties: event.properties, $set: event.$set, $set_once: event.$set_once }) as object) };
}

export function startAnalytics(userId: string) {
  if (!import.meta.env.PROD) return;
  if (!started) {
    posthog.init(ENV.POSTHOG_KEY, {
      api_host: ENV.POSTHOG_HOST,
      person_profiles: 'identified_only',
      persistence: 'localStorage',
      autocapture: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      capture_heatmaps: true,
      capture_performance: { web_vitals: true, network_timing: false },
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
      before_send: sanitize,
    });
    started = true;
  }
  posthog.opt_in_capturing({ captureEventName: false });
  posthog.identify(userId);
}

// Et nej eller et logud: intet sendes mere, og id'et i browseren slettes.
export function stopAnalytics() {
  if (!started) return;
  posthog.reset();
  posthog.opt_out_capturing();
}

export function trackPageview(path: string) {
  currentPath = path;
  if (started && posthog.has_opted_in_capturing()) posthog.capture('$pageview');
}
