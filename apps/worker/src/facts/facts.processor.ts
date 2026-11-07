import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { storyBibles, storyFacts, type Db } from '@storvify/db';
import { ExtractFactsJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { extractFacts } from '../ai/steps';
import { DB } from '../db/db.module';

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

    await this.db.transaction(async (tx) => {
      await tx.delete(storyFacts).where(eq(storyFacts.bookId, bookId));
      if (facts.length > 0) {
        await tx.insert(storyFacts).values(facts.map((fact) => ({ ...fact, bookId })));
      }
      await tx
        .update(storyBibles)
        .set({ status: 'review', error: null, promptVersion })
        .where(eq(storyBibles.bookId, bookId));
    });
    this.logger.log(`Extracted ${facts.length} facts for book ${bookId}`);
  }
}
