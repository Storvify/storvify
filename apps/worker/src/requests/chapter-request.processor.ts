import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  bookChapters,
  bookOutlines,
  bookWritings,
  chapterAudio,
  chapterRequests,
  type Db,
} from '@storvify/db';
import { BANNED_PHRASES } from '@storvify/prompts';
import {
  AUDIO_BUCKET,
  BookTemplateIdSchema,
  ChapterRequestJobSchema,
  QUEUES,
  SCRIBE_MODEL,
  scribeCost,
  transcribe,
  writingWords,
  type Locale,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { loadAnswers, loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, errorMessage, isFinalFailure } from '../ai/budget';
import { routeRequest } from '../ai/jev';
import { factCheck, rewriteForRequest } from '../ai/review';
import {
  bookContext,
  BriefSchema,
  chapterCodeCheck,
  chapterWords,
  type AiHooks,
} from '../ai/steps';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';
import { supabase } from '../supabase/supabase';

// Står foran ønsket i prompten og faktatjekket, så det, der er forkert, ikke
// læses som noget, der skal med i bogen.
const NOT_SAID: Record<Locale, string> = {
  da: 'Det her har jeg ikke sagt, så det skal ud af teksten:',
  en: 'I did not say this, so it must be taken out of the text:',
};

// Ønsket, når det er oplæsningen og ikke brugeren, der beder om en ændring.
const SOFTEN: Record<Locale, string> = {
  da: 'Oplæsningen kan ikke læse afsnittet op, som det står. Fortæl det samme mere nænsomt og uden grove eller voldsomme detaljer. Behold alle fakta, og find ikke på noget.',
  en: 'The narration cannot read the paragraph as it stands. Tell the same thing more gently, without graphic details. Keep every fact, and do not invent anything.',
};

/**
 * Et ønske om en ændring i ét kapitel (docs/BOOK_PIPELINE.md, "Gennemlæsning
 * og lås"): et indtalt ønske transskriberes, og lyden slettes; Jev vælger
 * handling og afsnit; Opus omskriver dem; kodetjek (5a) og faktatjek (5b)
 * kører på det ændrede, med ønsket som kilde. Forslaget venter på, at
 * brugeren vælger Behold eller Fortryd i api'en. Kan et afsnit ikke læses op
 * (audioBlocked), er ønsket og afsnittene givet, og brugeren får en mail.
 */
@Processor(QUEUES.chapterRequests)
export class ChapterRequestProcessor extends WorkerHost {
  private readonly logger = new Logger(ChapterRequestProcessor.name);
  private readonly audio = supabase.storage.from(AUDIO_BUCKET);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { requestId } = ChapterRequestJobSchema.parse(job.data);
    try {
      await this.handle(requestId);
    } catch (err) {
      if (isFinalFailure(job, err)) {
        const [request] = await this.db
          .update(chapterRequests)
          .set({ status: 'failed', error: errorMessage(err) })
          .where(and(eq(chapterRequests.id, requestId), eq(chapterRequests.status, 'pending')))
          .returning();
        if (request?.audioPath) await this.removeAudio(requestId, request.audioPath);
        // Uden et forslag kan brugeren stadig rette afsnittet eller springe det over.
        if (request) await this.tellBlocked(request);
      }
      throw err;
    }
  }

  private async handle(requestId: string): Promise<void> {
    const [row] = await this.db
      .select({ request: chapterRequests, chapter: bookChapters })
      .from(chapterRequests)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterRequests.chapterId))
      .where(eq(chapterRequests.id, requestId));
    // Slettet, eller allerede afgjort: intet at gøre.
    if (!row || row.request.status !== 'pending') return;
    const { request, chapter } = row;
    const bookId = chapter.bookId;

    const book = await loadBook(this.db, bookId);
    if (!book) return;
    const hooks = bookAiHooks(this.db, bookId);

    const [audio] = await this.db
      .select({ blocked: chapterAudio.blockedParagraphIds })
      .from(chapterAudio)
      .where(eq(chapterAudio.chapterId, chapter.id));

    let wish = request.audioBlocked ? SOFTEN[book.language] : request.wish;
    if (wish === null) wish = await this.transcribeWish(hooks, requestId, request, book.language);

    // Har brugeren markeret et afsnit, får Jev kun det, så kun det kan ændres.
    // Er afsnittet væk (kapitlet er skrevet om siden), vælger Jev i hele kapitlet.
    const marked = chapter.content.filter((p) => p.id === request.paragraphId);
    // "Det har jeg ikke sagt" om et afsnit er allerede et valg: ret fakta i det.
    if (request.notSaid) wish = `${NOT_SAID[book.language]} ${wish}`;
    const route = request.audioBlocked
      ? { action: 'tone' as const, paragraphIds: audio?.blocked ?? [] }
      : request.notSaid && marked.length > 0
        ? { action: 'facts' as const, paragraphIds: marked.map((p) => p.id) }
        : await routeRequest(hooks, {
            narrator: book.narrator,
            wish,
            paragraphs: (marked.length > 0 ? marked : chapter.content).map(({ id, text }) => ({ id, text })),
          });
    if (!route) {
      await this.db
        .update(chapterRequests)
        .set({ status: 'unclear' })
        .where(eq(chapterRequests.id, requestId));
      this.logger.log(`Request ${requestId} was unclear`);
      return;
    }

    const [outline] = await this.db
      .select({ proposals: bookOutlines.proposals, chosen: bookOutlines.chosen })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, bookId));
    const [writing] = await this.db
      .select({ brief: bookWritings.brief })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const proposal = outline?.chosen != null ? outline.proposals[outline.chosen] : undefined;
    const brief = BriefSchema.nullable().parse(writing?.brief ?? null);
    const outlineChapter = proposal?.chapters[chapter.index];
    if (!proposal || !brief || !outlineChapter) throw new Error('The book has no outline or brief');

    const template = BookTemplateIdSchema.parse(book.template);
    const answers = await loadAnswers(this.db, book, bookId);
    const facts = await loadFacts(this.db, bookId);
    const context = bookContext({
      locale: book.language,
      template,
      narrator: book.narrator,
      facts,
      answers,
    });

    const content = await rewriteForRequest(hooks, {
      locale: book.language,
      context,
      brief,
      paragraphs: chapter.content,
      action: route.action,
      wish,
      targets: route.paragraphIds,
      facts,
    });
    const before = new Map(chapter.content.map((p) => [p.id, p.text]));
    const changed = content.filter((p) => before.get(p.id) !== p.text);
    const changedIds = new Set(changed.map((p) => p.id));

    // 5a på hele kapitlet med ønsket som et svar, så navne og årstal fra
    // ønsket kendes. Kun fund på det ændrede og længden gemmes.
    const wishSource = { id: requestId, label: 'Ønske', topic: null, question: null, content: wish };
    const words = chapterWords(
      brief,
      chapter.index,
      writingWords(template, book.extraPages),
      proposal.chapters.length,
    );
    const codeIssues = chapterCodeCheck({
      narrator: book.narrator,
      chapter: outlineChapter,
      words,
      facts,
      answers: [...answers, wishSource],
      banned: BANNED_PHRASES[book.language],
    })(content).filter((issue) =>
      issue.paragraphId === null ? issue.kind === 'length' : changedIds.has(issue.paragraphId),
    );
    // 5b på de ændrede afsnit med ønsket som ekstra kilde.
    const claimIssues = await factCheck(hooks, {
      locale: book.language,
      narrator: book.narrator,
      paragraphs: changed,
      facts,
      answers,
      extra: [{ label: wishSource.label, text: wish }],
    });

    const [proposed] = await this.db
      .update(chapterRequests)
      .set({
        status: 'proposed',
        action: route.action,
        paragraphs: changed,
        issues: [...codeIssues, ...claimIssues],
      })
      .where(and(eq(chapterRequests.id, requestId), eq(chapterRequests.status, 'pending')))
      .returning();
    if (proposed) await this.tellBlocked(proposed);
    this.logger.log(`Proposed ${changed.length} paragraphs for request ${requestId}`);
  }

  /** Mail til skaberen, når et afsnit, der ikke kunne læses op, venter på et svar. */
  private async tellBlocked(request: typeof chapterRequests.$inferSelect): Promise<void> {
    if (!request.audioBlocked) return;
    const [chapter] = await this.db
      .select({ bookId: bookChapters.bookId })
      .from(bookChapters)
      .where(eq(bookChapters.id, request.chapterId));
    if (chapter) await sendBookMail(this.db, chapter.bookId, 'blocked');
  }

  /** Transskriberer et indtalt ønske, gemmer teksten og sletter lyden. */
  private async transcribeWish(
    hooks: AiHooks,
    requestId: string,
    request: typeof chapterRequests.$inferSelect,
    language: Parameters<typeof transcribe>[3],
  ): Promise<string> {
    if (!request.audioPath) throw new Error(`Request ${requestId} has no wish and no audio`);
    const { data: audio, error } = await this.audio.download(request.audioPath);
    if (error) throw error;
    const wish = await transcribe(
      ENV.ELEVENLABS_API_KEY,
      audio,
      request.audioPath.split('/').pop()!,
      language,
    );
    await this.db
      .update(chapterRequests)
      .set({ wish })
      .where(eq(chapterRequests.id, requestId));
    await hooks.after('chapter_request_transcription', {
      model: SCRIBE_MODEL,
      inputTokens: 0,
      outputTokens: 0,
      cost: scribeCost(request.audioDurationMs),
    });
    await this.removeAudio(requestId, request.audioPath);
    return wish;
  }

  private async removeAudio(requestId: string, path: string): Promise<void> {
    const { error } = await this.audio.remove([path]);
    if (error) throw error;
    await this.db
      .update(chapterRequests)
      .set({ audioPath: null })
      .where(eq(chapterRequests.id, requestId));
  }
}
