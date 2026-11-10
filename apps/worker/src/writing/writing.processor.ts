import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { bookChapters, bookOutlines, books, bookWritings, type Db } from '@storvify/db';
import { BANNED_PHRASES } from '@storvify/prompts';
import {
  BookTemplateIdSchema,
  QUEUES,
  TARGET_WORDS,
  WriteBookJobSchema,
  type Paragraph,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, asc, eq, ne } from 'drizzle-orm';
import { loadAnswers, loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { bookContext, BriefSchema, writeBrief, writeChapter } from '../ai/steps';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';

/**
 * Skriver bogen (docs/BOOK_PIPELINE.md, fase 4): først en skrivebrief, så
 * kapitlerne efter hinanden, hvert med kodetjekket (fase 5a). Selve trinene
 * er writeBrief og writeChapter i ai/steps.ts. Stopper jobbet, fortsætter
 * næste forsøg fra det første manglende kapitel, og briefen laves ikke igen.
 */
@Processor(QUEUES.writing)
export class WritingProcessor extends WorkerHost {
  private readonly logger = new Logger(WritingProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = WriteBookJobSchema.parse(job.data);
    try {
      await this.write(bookId);
    } catch (err) {
      if (isFinalFailure(job, err)) {
        await this.db
          .update(bookWritings)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(bookWritings.bookId, bookId));
      }
      throw err;
    }
  }

  private async write(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    const [outline] = await this.db
      .select({ proposals: bookOutlines.proposals, chosen: bookOutlines.chosen })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, bookId));
    const [writing] = await this.db
      .select({ brief: bookWritings.brief })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const proposal = outline?.chosen != null ? outline.proposals[outline.chosen] : undefined;
    if (!book || !proposal || !writing) return;

    const template = BookTemplateIdSchema.parse(book.template);
    const hooks = bookAiHooks(this.db, bookId);
    const answers = await loadAnswers(this.db, book, bookId);
    const facts = await loadFacts(this.db, bookId);
    const context = bookContext({
      locale: book.language,
      template,
      narrator: book.narrator,
      facts,
      answers,
    });

    let brief = BriefSchema.nullable().parse(writing.brief);
    if (!brief) {
      brief = await writeBrief(hooks, {
        locale: book.language,
        context,
        proposal,
        targetWords: TARGET_WORDS[template],
      });
      await this.db.update(bookWritings).set({ brief }).where(eq(bookWritings.bookId, bookId));
    }

    const done: { index: number; title: string; content: Paragraph[] }[] = await this.db
      .select({
        index: bookChapters.index,
        title: bookChapters.title,
        content: bookChapters.content,
      })
      .from(bookChapters)
      .where(eq(bookChapters.bookId, bookId))
      .orderBy(asc(bookChapters.index));

    let promptVersion = '';
    for (const [index, chapter] of proposal.chapters.entries()) {
      if (done.some((c) => c.index === index)) continue;
      const words =
        brief.chapters[index]?.words ??
        Math.round(TARGET_WORDS[template] / proposal.chapters.length);
      const written = await writeChapter(hooks, {
        locale: book.language,
        context,
        narrator: book.narrator,
        brief,
        index,
        chapter,
        words,
        previous: done,
        facts,
        answers,
        banned: BANNED_PHRASES[book.language],
      });
      promptVersion = written.promptVersion;
      await this.db.insert(bookChapters).values({
        bookId,
        index,
        title: chapter.title,
        content: written.paragraphs,
        issues: written.issues,
        wordCount: written.wordCount,
        promptVersion,
      });
      done.push({ index, title: chapter.title, content: written.paragraphs });
      this.logger.log(
        `Wrote chapter ${index + 1} of book ${bookId} (${written.issues.length} issues)`,
      );
    }

    const finished = await this.db
      .update(bookWritings)
      .set({ status: 'written', error: null })
      .where(and(eq(bookWritings.bookId, bookId), ne(bookWritings.status, 'written')))
      .returning({ bookId: bookWritings.bookId });
    if (promptVersion) {
      await this.db.update(books).set({ promptVersion }).where(eq(books.id, bookId));
    }
    if (finished.length > 0) await sendBookMail(this.db, bookId, 'written');
  }
}
