import { z } from 'zod';
import {
  BookActorSchema,
  resolveFlow,
  SentBookStageSchema,
  STAGES,
  type BookStage,
  type StoryMethod,
} from './flow';
import type { StoryBibleStatus } from './facts';
import type { OutlineStatus } from './outline';
import type { WritingStatus } from './writing';
import type { ReadAloud } from './voice';
import { FREE_TALK_MINIMUM_MINUTES } from './memories';
import { SETUP_STEPS, type SetupStep } from './setup';

/**
 * Hvor langt en bog er, som brugeren oplever det. Udregnes i api'en og sendes
 * med hver bog, så web og mobil viser det samme. Trinene og vægtene står i
 * flow.ts, modellen i docs/STORY_FLOW.md.
 */
export const BookProgressSchema = z.object({
  stage: SentBookStageSchema,
  percent: z.number().int().min(0).max(100),
  actor: BookActorSchema,
});
export type BookProgress = z.infer<typeof BookProgressSchema>;

// Procenten er vægtene af de trin, der er klaret, plus det, der kan måles i
// det aktuelle. Opsætningen måles i trin. Interviewet måles ikke endnu.
// Minderne måles i fortalte minutter op til minimum. Når story bible er
// startet, er indsamlingen klaret; mens AI'en læser, er det vores tur. Det
// samme gælder dispositionen, mens AI'en laver forslagene.
// Ingen af målene kan gå ned, så procenten går ikke baglæns.
export function bookProgress(book: {
  method: StoryMethod;
  setupStep: SetupStep | null;
  // Fortalte minutter i Fortæl frit (memoryMinutes i memories.ts).
  memoryMinutes?: number;
  // Status for bogens story bible, eller null før den er startet.
  factsStatus?: StoryBibleStatus | null;
  // Status for bogens disposition, eller null før den er startet.
  outlineStatus?: OutlineStatus | null;
  // Skrivningen: status og skrevne kapitler ud af dispositionens, og om
  // brugeren har godkendt og dermed låst teksten.
  writing?: { status: WritingStatus; done: number; total: number; locked?: boolean } | null;
  // Brugerens stemmevalg på smagsprøven: egen stemme eller en af Storvifys.
  readAloud?: ReadAloud | null;
  // Om bogen er betalt (Stripe-webhooken har sat books.paid_at).
  paid?: boolean;
}): BookProgress {
  const flow = resolveFlow(book);
  const total = flow.reduce((sum, stage) => sum + STAGES[stage].weight, 0);
  const at = (stage: BookStage, done: number, actor = STAGES[stage].actor): BookProgress => {
    const before = flow.slice(0, flow.indexOf(stage)).reduce((sum, s) => sum + STAGES[s].weight, 0);
    return {
      stage,
      percent: Math.round((100 * (before + STAGES[stage].weight * done)) / total),
      actor,
    };
  };

  if (book.setupStep !== null) {
    return at('setup', SETUP_STEPS.indexOf(book.setupStep) / SETUP_STEPS.length);
  }
  if (book.factsStatus === 'approved') {
    if (book.outlineStatus === 'chosen') {
      // Skrivningen måles i skrevne kapitler. Når alle er skrevet, læser
      // brugeren bogen og godkender den. Så er teksten låst, og brugeren
      // hører smagsprøven, vælger stemme og køber bogen. Klar er den først,
      // når den er betalt, og stemmen er valgt (en gavebog er betalt på
      // forhånd); lydbogen laves bagefter.
      const { status, done = 0, total = 0, locked = false } = book.writing ?? {};
      if (status === 'written' && !locked) return at('review', 0);
      if (status === 'written') {
        return book.paid && book.readAloud ? at('ready', 0) : at('sample', 0);
      }
      return at('writing', total > 0 ? done / total : 0);
    }
    const choosing = book.outlineStatus === 'choosing' || book.outlineStatus === 'failed';
    return at('outline', 0, choosing ? 'user' : 'storvify');
  }
  if (book.factsStatus) {
    return at('facts', 0, book.factsStatus === 'extracting' ? 'storvify' : 'user');
  }
  const collecting = flow[flow.indexOf('setup') + 1]!;
  const told =
    collecting === 'memories'
      ? Math.min(1, (book.memoryMinutes ?? 0) / FREE_TALK_MINIMUM_MINUTES)
      : 0;
  return at(collecting, told);
}
