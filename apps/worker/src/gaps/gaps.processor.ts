import { randomUUID } from 'node:crypto';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { memoryGaps, type Db } from '@storvify/db';
import { FindGapsJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { findGaps } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Finder hullerne i en Fortæl frit-bogs minder og foreslår få spørgsmål
 * (docs/BOOK_PIPELINE.md, fase 1b). Selve trinnet er findGaps i ai/steps.ts;
 * her hentes og gemmes. Kører jobbet igen, erstattes spørgsmålene.
 */
@Processor(QUEUES.gaps)
export class GapsProcessor extends WorkerHost {
  private readonly logger = new Logger(GapsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = FindGapsJobSchema.parse(job.data);
    try {
      const book = await loadBook(this.db, bookId);
      if (!book) return;
      const answers = await loadAnswers(this.db, book, bookId);
      const { questions, promptVersion } = await findGaps(bookAiHooks(this.db, bookId), {
        locale: book.language,
        narrator: book.narrator,
        answers,
      });
      await this.db
        .update(memoryGaps)
        .set({
          status: 'ready',
          error: null,
          promptVersion,
          questions: questions.map((text) => ({ id: randomUUID(), text, status: 'open' as const })),
        })
        .where(eq(memoryGaps.bookId, bookId));
      this.logger.log(`Found ${questions.length} gap questions for book ${bookId}`);
    } catch (err) {
      // Hullerne er et tilbud: fejler de, kan bogen stadig gøres klar.
      if (isFinalFailure(job, err)) {
        await this.db
          .update(memoryGaps)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(memoryGaps.bookId, bookId));
      }
      throw err;
    }
  }
}
