import { useMemo } from 'react';

// Tallene på overblikket. Indtil api'en har et admin-endpoint (besøgende fra
// Umami, signups og betalinger fra databasen), er de genererede eksempeldata.
// Når endpointet findes, er det kun useMetrics, der skal skiftes ud.

export type DailyCount = { date: string; count: number };
export type WeeklyCount = { week: number; count: number };

export type Metrics = {
  sample: boolean;
  visitors: { total: number; previous: number; daily: DailyCount[] };
  signups: { total: number; previous: number; weekly: WeeklyCount[] };
  paying: { total: number; previous: number };
};

// Fast seed, så eksempeltallene ikke hopper ved hver genindlæsning.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function isoWeek(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function sampleMetrics(): Metrics {
  const rand = random(42);
  const today = new Date();

  const daily = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (29 - i));
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const trend = 60 + i * 2.4;
    return {
      date: date.toISOString().slice(0, 10),
      count: Math.round(trend * (weekend ? 1.25 : 1) + rand() * 30),
    };
  });

  const weekly = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (11 - i) * 7);
    return { week: isoWeek(date), count: Math.round(14 + i * 2.2 + rand() * 9) };
  });

  const visitors = daily.reduce((sum, d) => sum + d.count, 0);
  return {
    sample: true,
    visitors: { total: visitors, previous: Math.round(visitors * 0.82), daily },
    signups: { total: 132, previous: 104, weekly },
    paying: { total: 21, previous: 15 },
  };
}

export function useMetrics(): Metrics {
  return useMemo(() => sampleMetrics(), []);
}
