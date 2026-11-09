import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { bookChapters, bookWritings, type Db } from '@storvify/db';
import type { BookChapters } from '@storvify/shared';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

/**
 * Bogens tekst til gennemlæsningen (docs/BOOK_PIPELINE.md, "Gennemlæsning og
 * lås"). Kapitlerne skrives i workeren; her læser brugeren dem og godkender,
 * og godkendelsen låser teksten, før der laves lyd.
 */
@Injectable()
export class ChaptersService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
  ) {}

  async get(userId: string, bookId: string): Promise<BookChapters> {
    await this.books.get(userId, bookId);
    const [writing] = await this.db
      .select({ status: bookWritings.status })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const rows = await this.db
      .select({
        index: bookChapters.index,
        title: bookChapters.title,
        wordCount: bookChapters.wordCount,
        content: bookChapters.content,
        lockedAt: bookChapters.lockedAt,
      })
      .from(bookChapters)
      .where(eq(bookChapters.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    return {
      status: writing?.status ?? null,
      locked: rows.length > 0 && rows.every((row) => row.lockedAt !== null),
      chapters: rows.map((row) => ({
        index: row.index,
        title: row.title,
        wordCount: row.wordCount,
        paragraphs: row.content.map(({ id, text }) => ({ id, text })),
      })),
    };
  }

  // Godkendelsen låser alle kapitler på én gang. Kun når bogen er færdigskrevet,
  // og kun én gang.
  async approve(userId: string, bookId: string): Promise<BookChapters> {
    const text = await this.get(userId, bookId);
    if (text.status !== 'written') throw new ConflictException('The book is not written yet');
    if (text.locked) throw new ConflictException('The text is already locked');
    await this.db
      .update(bookChapters)
      .set({ lockedAt: new Date() })
      .where(and(eq(bookChapters.bookId, bookId), isNull(bookChapters.lockedAt)));
    return this.get(userId, bookId);
  }
}
