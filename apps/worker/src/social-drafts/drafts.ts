import { POST_SLOTS } from '@storvify/shared';
import { z } from 'zod';

// Det, Claude svarer med: ét objekt pr. udkast. Felter, et format ikke
// bruger, er tomme (struktureret output kan ikke have en union pr. format).
export const DraftsSchema = z.object({
  drafts: z.array(
    z.object({
      day: z.number().int().min(0).max(6),
      slot: z.enum(['morning', 'evening']),
      format: z.enum(['image', 'reel', 'carousel']),
      caption: z.string(),
      headline: z.string(),
      body: z.string(),
      lines: z.array(z.string()),
      slides: z.array(z.object({ headline: z.string(), body: z.string() })),
      // Den engelske udgave af felterne ovenfor (prompt v4).
      caption_en: z.string(),
      headline_en: z.string(),
      body_en: z.string(),
      lines_en: z.array(z.string()),
      slides_en: z.array(z.object({ headline: z.string(), body: z.string() })),
      bookId: z.string(),
      ideaId: z.string(),
      campaignId: z.string(),
    }),
  ),
});
export type Draft = z.infer<typeof DraftsSchema>['drafts'][number];

/** Den engelske udgave af et udkast, med samme felter som den danske. */
export function englishOf(draft: Draft): Draft {
  return {
    ...draft,
    caption: draft.caption_en,
    headline: draft.headline_en,
    body: draft.body_en,
    lines: draft.lines_en,
    slides: draft.slides_en,
  };
}

/** Datoen ("YYYY-MM-DD") i dansk tid. */
export function copenhagenDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Copenhagen' }).format(date);
}

/** Et klokkeslæt en given dag i dansk tid som et tidspunkt (sommer- og vintertid). */
export function copenhagenTime(day: string, time: string): Date {
  const guess = new Date(`${day}T${time}:00Z`);
  const local = new Date(guess.toLocaleString('en-US', { timeZone: 'Europe/Copenhagen' }));
  const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (local.getTime() - utc.getTime()));
}

/** Mandagen i ugen efter `now` ("YYYY-MM-DD"), i dansk tid. */
export function nextMonday(now: Date): string {
  const today = new Date(`${copenhagenDay(now)}T12:00:00Z`);
  const untilMonday = ((8 - today.getUTCDay()) % 7) || 7;
  today.setUTCDate(today.getUTCDate() + untilMonday);
  return today.toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Et tilfældigt klokkeslæt i tidsrummet (hele 5 minutter), så opslagene ikke
 * altid kommer på samme minut. Senest 30 minutter før tidsrummet slutter.
 */
export function slotTime(slot: Draft['slot'], random = Math.random): string {
  const { from, to } = POST_SLOTS[slot === 'morning' ? 0 : 1];
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const steps = (minutes(to) - 30 - minutes(from)) / 5;
  const at = minutes(from) + Math.floor(random() * (steps + 1)) * 5;
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
}

/** Højst ét udkast pr. dag og tidsrum; resten af Claudes forslag springes over. */
export function onePerSlot(drafts: Draft[], max: number): Draft[] {
  const seen = new Set<string>();
  return drafts
    .filter((d) => {
      const key = `${d.day}-${d.slot}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, max);
}
