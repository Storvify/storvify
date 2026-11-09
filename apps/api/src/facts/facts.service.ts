import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  interviewMessages,
  interviewSessions,
  storyBibles,
  storyFacts,
  type Db,
} from '@storvify/db';
import {
  FactKindSchema,
  QUEUES,
  storyMethod,
  type BookFacts,
  type ExtractFactsJob,
  type UpdateFact,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, count, eq, isNull } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';
import { OutlineService } from '../outline/outline.service';

/**
 * Bogens story bible (docs/BOOK_PIPELINE.md, fase 2). Udtrækket kører i
 * workeren; her startes det, og brugeren retter og godkender bagefter.
 */
@Injectable()
export class FactsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.facts) private readonly queue: Queue<ExtractFactsJob>,
    private readonly outline: OutlineService,
  ) {}

  // Kan startes, når der er fortalt nok: alle emner i en guidet bog, minimum
  // i Fortæl frit. Alle lydsvar skal være transskriberet. Er udtrækket fejlet,
  // kan det startes igen.
  async start(userId: string, bookId: string): Promise<BookFacts> {
    const book = await this.books.get(userId, bookId);
    if (book.setupStep) throw new ConflictException('Setup is not complete');
    if (storyMethod(book.templateId) === 'free') {
      const { minutes, minimumMinutes } = await this.books.getMemories(userId, bookId);
      if (minutes < minimumMinutes) throw new ConflictException('Not enough told yet');
    } else {
      const story = await this.books.getStory(userId, bookId);
      if (story.topics.some((topic) => topic.status !== 'done')) {
        throw new ConflictException('Not all topics are told yet');
      }
    }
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
    if (waiting && waiting.count > 0) throw new ConflictException('Answers are still transcribed');

    // Kun én ad gangen: rækken oprettes, eller en fejlet sættes i gang igen.
    const started = await this.db
      .insert(storyBibles)
      .values({ bookId, status: 'extracting' })
      .onConflictDoUpdate({
        target: storyBibles.bookId,
        set: { status: 'extracting', error: null },
        setWhere: eq(storyBibles.status, 'failed'),
      })
      .returning({ bookId: storyBibles.bookId });
    if (started.length === 0) throw new ConflictException('Facts are already extracted');

    await this.queue.add(
      'extract',
      { bookId },
      { attempts: 3, backoff: { type: 'exponential', delay: 30_000 }, removeOnComplete: true },
    );
    return this.get(userId, bookId);
  }

  // Markerede fakta først, så brugeren ser dem, der skal tjekkes.
  async get(userId: string, bookId: string): Promise<BookFacts> {
    await this.books.get(userId, bookId);
    const [bible] = await this.db
      .select({ status: storyBibles.status, updatedAt: storyBibles.updatedAt })
      .from(storyBibles)
      .where(eq(storyBibles.bookId, bookId));
    if (!bible) return { status: null, facts: [], startedAt: null };
    const rows = await this.db
      .select()
      .from(storyFacts)
      .where(eq(storyFacts.bookId, bookId))
      .orderBy(asc(storyFacts.createdAt));
    const kinds = FactKindSchema.options;
    const facts = rows
      .map((row) => ({
        id: row.id,
        kind: row.kind,
        value: row.value,
        detail: row.detail,
        quote: row.quote,
        supported: row.supported,
        edited: row.editedAt !== null,
      }))
      .sort(
        (a, b) =>
          Number(a.supported || a.edited) - Number(b.supported || b.edited) ||
          kinds.indexOf(a.kind) - kinds.indexOf(b.kind),
      );
    // Rækken ændres, når udtrækket starter, så updated_at er starttidspunktet.
    const startedAt = bible.status === 'extracting' ? bible.updatedAt.toISOString() : null;
    return { status: bible.status, facts, startedAt };
  }

  async update(
    userId: string,
    bookId: string,
    factId: string,
    input: UpdateFact,
  ): Promise<BookFacts> {
    await this.inReview(userId, bookId);
    const updated = await this.db
      .update(storyFacts)
      .set({ value: input.value, detail: input.detail, editedAt: new Date() })
      .where(and(eq(storyFacts.id, factId), eq(storyFacts.bookId, bookId)))
      .returning({ id: storyFacts.id });
    if (updated.length === 0) throw new NotFoundException(`Fact ${factId} not found`);
    return this.get(userId, bookId);
  }

  // Efter godkendelsen er story bible den eneste sandhed (docs/DOMAIN.md), og
  // forslagene til dispositionen startes (fase 3).
  async approve(userId: string, bookId: string): Promise<BookFacts> {
    await this.inReview(userId, bookId);
    await this.db
      .update(storyBibles)
      .set({ status: 'approved', approvedAt: new Date() })
      .where(eq(storyBibles.bookId, bookId));
    await this.outline.draft(bookId);
    return this.get(userId, bookId);
  }

  private async inReview(userId: string, bookId: string) {
    const { status } = await this.get(userId, bookId);
    if (status !== 'review') throw new ConflictException('Facts are not ready for review');
  }
}
