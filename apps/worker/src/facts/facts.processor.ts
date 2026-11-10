import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { storyBibles, storyFacts, type Db } from '@storvify/db';
import { ExtractFactsJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, eq, ne } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { extractFacts } from '../ai/steps';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';

/**
 * Udtrækker bogens story bible fra alle transskriberede svar og minder
 * (docs/BOOK_PIPELINE.md, fase 2). Selve trinnet er extractFacts i
 * ai/steps.ts; her hentes og gemmes. Kører jobbet igen, erstattes fakta, så
 * det er idempotent.
 */
@Processor(QUEUES.facts)
export class FactsProcessor extends WorkerHost {
  private readonly logger = new Logger(FactsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = ExtractFactsJobSchema.parse(job.data);
    try {
      await this.extract(bookId);
    } catch (err) {
      // Brugeren skal kunne se fejlen og starte igen.
      if (isFinalFailure(job, err)) {
        await this.db
          .update(storyBibles)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(storyBibles.bookId, bookId));
      }
      throw err;
    }
  }

  private async extract(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    if (!book) return;
    const answers = await loadAnswers(this.db, book, bookId);
    const { facts, promptVersion } = await extractFacts(bookAiHooks(this.db, bookId), {
      locale: book.language,
      narrator: book.narrator,
      answers,
    });

    const reviewing = await this.db.transaction(async (tx) => {
      await tx.delete(storyFacts).where(eq(storyFacts.bookId, bookId));
      if (facts.length > 0) {
        await tx.insert(storyFacts).values(facts.map((fact) => ({ ...fact, bookId })));
      }
      // Kun et skift til review giver en mail, så et job, der kører igen, ikke sender to.
      return tx
        .update(storyBibles)
        .set({ status: 'review', error: null, promptVersion })
        .where(and(eq(storyBibles.bookId, bookId), ne(storyBibles.status, 'review')))
        .returning({ bookId: storyBibles.bookId });
    });
    if (reviewing.length > 0) await sendBookMail(this.db, bookId, 'facts');
    this.logger.log(`Extracted ${facts.length} facts for book ${bookId}`);
  }
}
