import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { interviewMessages, interviewSessions, memoryGaps, type Db } from '@storvify/db';
import {
  QUEUES,
  storyMethod,
  type BookGaps,
  type FindGapsJob,
  type UpdateGapQuestion,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, count, eq, isNull } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

/**
 * Luk hullerne i Fortæl frit (docs/BOOK_PIPELINE.md, fase 1b). Workeren
 * finder hullerne og formulerer spørgsmålene; her startes det, og brugeren
 * svarer eller springer over. Spørgsmålene er et tilbud: fakta kan startes
 * uden dem (FactsService.start).
 */
@Injectable()
export class GapsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.gaps) private readonly queue: Queue<FindGapsJob>,
  ) {}

  async get(userId: string, bookId: string): Promise<BookGaps> {
    await this.books.getAsCreator(userId, bookId);
    const [row] = await this.db
      .select({ status: memoryGaps.status, questions: memoryGaps.questions })
      .from(memoryGaps)
      .where(eq(memoryGaps.bookId, bookId));
    return row ?? { status: null, questions: [] };
  }

  // Kan startes én gang, når minimum er nået i en fri bog, som stadig samler
  // minder, og alle lydminder er skrevet ned. Er det fejlet, kan det startes igen.
  async start(userId: string, bookId: string): Promise<BookGaps> {
    const book = await this.books.getAsCreator(userId, bookId);
    if (storyMethod(book.templateId) !== 'free' || book.progress.stage !== 'memories') {
      throw new ConflictException('The book is not collecting memories');
    }
    const { minutes, minimumMinutes } = await this.books.getMemories(userId, bookId);
    if (minutes < minimumMinutes) throw new ConflictException('Not enough told yet');
    const [waiting] = await this.db
      .select({ count: count() })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(
        and(
          eq(interviewSessions.bookId, bookId),
          isNull(interviewMessages.content),
          isNull(interviewMessages.audioDeletedAt),
        ),
      );
    if (waiting && waiting.count > 0) throw new ConflictException('Memories are still transcribed');

    // Kun én ad gangen: rækken oprettes, eller en fejlet sættes i gang igen.
    const started = await this.db
      .insert(memoryGaps)
      .values({ bookId, status: 'finding' })
      .onConflictDoUpdate({
        target: memoryGaps.bookId,
        set: { status: 'finding', error: null },
        setWhere: eq(memoryGaps.status, 'failed'),
      })
      .returning({ bookId: memoryGaps.bookId });
    if (started.length > 0) {
      await this.queue.add(
        'find',
        { bookId },
        { attempts: 3, backoff: { type: 'exponential', delay: 30_000 }, removeOnComplete: true },
      );
    }
    return this.get(userId, bookId);
  }

  async update(
    userId: string,
    bookId: string,
    questionId: string,
    input: UpdateGapQuestion,
  ): Promise<BookGaps> {
    const { questions } = await this.get(userId, bookId);
    if (!questions.some((question) => question.id === questionId)) {
      throw new NotFoundException(`Question ${questionId} not found`);
    }
    await this.db
      .update(memoryGaps)
      .set({
        questions: questions.map((question) =>
          question.id === questionId ? { ...question, status: input.status } : question,
        ),
      })
      .where(eq(memoryGaps.bookId, bookId));
    return this.get(userId, bookId);
  }
}
