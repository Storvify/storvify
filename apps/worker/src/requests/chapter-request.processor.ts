import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  aiUsage,
  bookChapters,
  bookOutlines,
  bookWritings,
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
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { loadAnswers, loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { routeRequest } from '../ai/jev';
import { factCheck, rewriteForRequest } from '../ai/review';
import { bookContext, BriefSchema, chapterCodeCheck } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Et ønske om en ændring i ét kapitel (docs/BOOK_PIPELINE.md, "Gennemlæsning
 * og lås"): et indtalt ønske transskriberes, og lyden slettes; Jev vælger
 * handling og afsnit; Opus omskriver dem; kodetjek (5a) og faktatjek (5b)
 * kører på det ændrede, med ønsket som kilde. Forslaget venter på, at
 * brugeren vælger Behold eller Fortryd i api'en.
 */
@Processor(QUEUES.chapterRequests)
export class ChapterRequestProcessor extends WorkerHost {
  private readonly logger = new Logger(ChapterRequestProcessor.name);
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(AUDIO_BUCKET);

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
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(and(eq(chapterRequests.id, requestId), eq(chapterRequests.status, 'pending')))
          .returning({ audioPath: chapterRequests.audioPath });
        if (request?.audioPath) await this.removeAudio(requestId, request.audioPath);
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

    let wish = request.wish;
    if (wish === null) wish = await this.transcribeWish(requestId, bookId, request, book.language);

    // Har brugeren markeret et afsnit, får Jev kun det, så kun det kan ændres.
    // Er afsnittet væk (kapitlet er skrevet om siden), vælger Jev i hele kapitlet.
    const marked = chapter.content.filter((p) => p.id === request.paragraphId);
    const route = await routeRequest(hooks, {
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
    const words =
      brief.chapters[chapter.index]?.words ??
      Math.round(writingWords(template, book.extraPages) / proposal.chapters.length);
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

    await this.db
      .update(chapterRequests)
      .set({
        status: 'proposed',
        action: route.action,
        paragraphs: changed,
        issues: [...codeIssues, ...claimIssues],
      })
      .where(and(eq(chapterRequests.id, requestId), eq(chapterRequests.status, 'pending')));
    this.logger.log(`Proposed ${changed.length} paragraphs for request ${requestId}`);
  }

  /** Transskriberer et indtalt ønske, gemmer teksten og sletter lyden. */
  private async transcribeWish(
    requestId: string,
    bookId: string,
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
    await this.db.insert(aiUsage).values({
      bookId,
      step: 'chapter_request_transcription',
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
