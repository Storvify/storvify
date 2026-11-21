'use client';

import posthog, { type CaptureResult } from 'posthog-js';
import { useEffect } from 'react';

// Besøgende på landingen tælles med PostHog (EU) uden cookies: intet gemmes i
// browseren, og PostHog tæller unikke besøgende ud fra et dagligt hash på sin
// server (docs/DEPLOYMENT.md, "PostHog"). Derfor intet samtykkebanner. Kun
// sidevisninger, ingen klik, og kun i produktion.

// Kun stien og utm-parametrene kommer med. Resten af query kan være fx et
// Stripe-session-id efter et køb.
function cleanUrl(value: unknown) {
  if (typeof value !== 'string') return value;
  try {
    const url = new URL(value);
    const utm = [...url.searchParams].filter(([key]) => key.startsWith('utm_'));
    url.search = new URLSearchParams(utm).toString();
    url.hash = '';
    return url.toString();
  } catch {
    return value;
  }
}

function sanitize(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  return { ...event, properties: { ...event.properties, $current_url: cleanUrl(event.properties.$current_url) } };
}

export function Analytics({ apiKey, host }: { apiKey: string; host: string }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    posthog.init(apiKey, {
      api_host: host,
      cookieless_mode: 'always',
      persistence: 'memory',
      person_profiles: 'never',
      capture_pageview: 'history_change',
      capture_pageleave: false,
      autocapture: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      before_send: sanitize,
    });
  }, [apiKey, host]);

  return null;
}
