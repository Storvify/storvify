import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { bookOutlines, storyBibles, type Db } from '@storvify/db';
import { QUEUES, type BookOutline, type DraftOutlineJob } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';
import { enqueue } from '../queues/enqueue';

/**
 * Bogens disposition (docs/BOOK_PIPELINE.md, fase 3). Forslagene laves i
 * workeren, når story bible er godkendt; her vælger brugeren.
 */
@Injectable()
export class OutlineService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.outline) private readonly queue: Queue<DraftOutlineJob>,
  ) {}

  async get(userId: string, bookId: string): Promise<BookOutline> {
    await this.books.getAsCreator(userId, bookId);
    const [row] = await this.db
      .select({
        status: bookOutlines.status,
        proposals: bookOutlines.proposals,
        chosen: bookOutlines.chosen,
        updatedAt: bookOutlines.updatedAt,
      })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, bookId));
    if (!row) return { status: null, proposals: [], chosen: null, startedAt: null };
    const { updatedAt, ...outline } = row;
    // Rækken ændres, når forslagene startes, og når et forslag vælges, så
    // updated_at er starttidspunktet for forslagene og derefter for kapitel 1.
    const working = row.status === 'drafting' || row.status === 'chosen';
    return { ...outline, startedAt: working ? updatedAt.toISOString() : null };
  }

  /**
   * Starter forslagene. Kaldes, når story bible er godkendt, og igen, når de
   * er fejlet. Kun én ad gangen. Kan køen ikke nås, sættes dispositionen til
   * fejlet, så "Prøv igen" står i overblikket, og kaldet fejler.
   */
  async draft(bookId: string): Promise<void> {
    const started = await this.db
      .insert(bookOutlines)
      .values({ bookId, status: 'drafting' })
      .onConflictDoUpdate({
        target: bookOutlines.bookId,
        set: { status: 'drafting', error: null },
        setWhere: eq(bookOutlines.status, 'failed'),
      })
      .returning({ bookId: bookOutlines.bookId });
    if (started.length === 0) throw new ConflictException('The outline is already drafted');
    try {
      await enqueue(
        this.queue.add(
          'draft',
          { bookId },
          { attempts: 3, backoff: { type: 'exponential', delay: 30_000 }, removeOnComplete: true },
        ),
      );
    } catch (error) {
      await this.db
        .update(bookOutlines)
        .set({ status: 'failed', error: error instanceof Error ? error.message : String(error) })
        .where(eq(bookOutlines.bookId, bookId));
      throw error;
    }
  }

  async retry(userId: string, bookId: string): Promise<BookOutline> {
    await this.books.getAsCreator(userId, bookId);
    const [approved] = await this.db
      .select({ bookId: storyBibles.bookId })
      .from(storyBibles)
      .where(and(eq(storyBibles.bookId, bookId), eq(storyBibles.status, 'approved')));
    if (!approved) throw new ConflictException('The facts are not approved');
    await this.draft(bookId);
    return this.get(userId, bookId);
  }

  async choose(userId: string, bookId: string, index: number): Promise<BookOutline> {
    const outline = await this.get(userId, bookId);
    if (outline.status !== 'choosing') throw new ConflictException('There is nothing to choose');
    if (index >= outline.proposals.length) throw new BadRequestException(`No proposal ${index}`);
    await this.db
      .update(bookOutlines)
      .set({ status: 'chosen', chosen: index })
      .where(eq(bookOutlines.bookId, bookId));
    // Bogen skrives, så snart formen er valgt (fase 4).
    await this.books.startWriting(bookId);
    return this.get(userId, bookId);
  }
}
