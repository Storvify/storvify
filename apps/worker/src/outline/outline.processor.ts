import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { bookOutlines, startBookWriting, type Db } from '@storvify/db';
import {
  DraftOutlineJobSchema,
  JOB_NAMES,
  QUEUES,
  WRITE_BOOK_JOB,
  type WriteBookJob,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, eq, ne } from 'drizzle-orm';
import { loadBook, loadFacts } from '../ai/book-context';
import { bookAiHooks, errorMessage, isFinalFailure } from '../ai/budget';
import { draftOutline } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Laver bogens disposition ud fra den godkendte story bible
 * (docs/BOOK_PIPELINE.md, fase 3). Selve trinnet er draftOutline i
 * ai/steps.ts. Opus vælger formen, og emnernes rækkefølge er brugerens, så
 * dispositionen er valgt med det samme, og skrivningen (fase 4) går i gang.
 */
@Processor(QUEUES.outline)
export class OutlineProcessor extends WorkerHost {
  private readonly logger = new Logger(OutlineProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.writing) private readonly writing: Queue<WriteBookJob>,
  ) {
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
          .set({ status: 'failed', error: errorMessage(err) })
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

    // Kun én gang: en disposition, der allerede er valgt, røres ikke.
    const chosen = await this.db
      .update(bookOutlines)
      .set({ status: 'chosen', proposals, chosen: 0, error: null, promptVersion })
      .where(and(eq(bookOutlines.bookId, bookId), ne(bookOutlines.status, 'chosen')))
      .returning({ bookId: bookOutlines.bookId });
    if (chosen.length === 0) return;
    if (await startBookWriting(this.db, bookId)) {
      await this.writing.add(JOB_NAMES.writeBook, { bookId }, WRITE_BOOK_JOB);
    }
    this.logger.log(`Drafted the outline for book ${bookId} and started writing`);
  }
}
