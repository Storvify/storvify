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
import { bookMinutes } from './memories';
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
  // Sider oven i bogtypens fra en gave. Gør minimummet i Fortæl frit større.
  extraPages?: number;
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
  // Oplæsningen af hele bogen: kapitler med lyd ud af alle. Null for en bog
  // uden oplæsning (købt før lydbøgerne). blocked: kapitler med et afsnit, der
  // ikke kunne læses op, og som venter på brugeren.
  audio?: { done: number; total: number; blocked?: number } | null;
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
      // Betalingsmuren (docs/DOMAIN.md): først skrives kapitel 1 (vores
      // tur). Så hører brugeren smagsprøven, vælger stemme og køber bogen.
      // En gavebog er betalt på forhånd, men stemmen vælges stadig her.
      // Efter købet måles skrivningen i skrevne kapitler. Når alle er
      // skrevet, læser brugeren bogen og godkender den. Så læses hele bogen
      // op (vores tur), og først bagefter er den klar. En bog uden oplæsning
      // (købt før lydbøgerne) er klar uden lydbog.
      const { status, done = 0, total = 0, locked = false } = book.writing ?? {};
      if (!book.paid || !book.readAloud) return at('sample', 0, done > 0 ? 'user' : 'storvify');
      if (status !== 'written') return at('writing', total > 0 ? done / total : 0);
      if (!locked) return at('review', 0);
      const audio = book.audio;
      return audio && audio.done < audio.total
        ? at('voicing', audio.done / audio.total, audio.blocked ? 'user' : 'storvify')
        : at('ready', 0);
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
      ? Math.min(1, (book.memoryMinutes ?? 0) / bookMinutes('free', book.extraPages))
      : 0;
  return at(collecting, told);
}
