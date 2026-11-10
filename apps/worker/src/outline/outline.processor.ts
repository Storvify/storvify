import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { bookOutlines, type Db } from '@storvify/db';
import { DraftOutlineJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, eq, ne } from 'drizzle-orm';
import { loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { draftOutline } from '../ai/steps';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';

/**
 * Foreslår 2-3 dispositioner ud fra den godkendte story bible
 * (docs/BOOK_PIPELINE.md, fase 3). Selve trinnet er draftOutline i
 * ai/steps.ts. Kører jobbet igen, erstattes forslagene.
 */
@Processor(QUEUES.outline)
export class OutlineProcessor extends WorkerHost {
  private readonly logger = new Logger(OutlineProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = DraftOutlineJobSchema.parse(job.data);
    try {
      await this.draft(bookId);
    } catch (err) {
      if (isFinalFailure(job, err)) {
        await this.db
          .update(bookOutlines)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(bookOutlines.bookId, bookId));
      }
      throw err;
    }
  }

  private async draft(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    if (!book) return;
    const facts = await loadFacts(this.db, bookId);
    const { proposals, promptVersion } = await draftOutline(bookAiHooks(this.db, bookId), {
      locale: book.language,
      narrator: book.narrator,
      // Skabelonens emner er rammen i en guidet bog. Fortæl frit har ingen.
      frame: book.topics.map((t) => t.title),
      facts,
    });

    const choosing = await this.db
      .update(bookOutlines)
      .set({ status: 'choosing', proposals, chosen: null, error: null, promptVersion })
      .where(and(eq(bookOutlines.bookId, bookId), ne(bookOutlines.status, 'choosing')))
      .returning({ bookId: bookOutlines.bookId });
    if (choosing.length > 0) await sendBookMail(this.db, bookId, 'outline');
    this.logger.log(`Drafted ${proposals.length} outlines for book ${bookId}`);
  }
}
