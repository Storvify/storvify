import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { bookAccess, books, profiles, type Db } from '@storvify/db';
import { getTemplate } from '@storvify/prompts';
import {
  bookProgress,
  nextSetupStep,
  QUEUES,
  type Book,
  type CreateBook,
  type SetupStep,
  type WriteChapterJob,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { DB } from '../db/db.module';

type BookRow = typeof books.$inferSelect;

function toBook(row: BookRow): Book {
  return {
    id: row.id,
    title: row.title,
    locale: row.language,
    status: row.status,
    templateId: row.template,
    setupStep: row.setupStep,
    progress: bookProgress(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Brugeren ser kun bøger med en række i book_access, der ikke er arkiveret.
const hasAccess = (userId: string) =>
  and(
    eq(bookAccess.bookId, books.id),
    eq(bookAccess.userId, userId),
    isNull(bookAccess.archivedAt),
  );

@Injectable()
export class BooksService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.writing) private readonly writingQueue: Queue<WriteChapterJob>,
  ) {}

  async list(userId: string): Promise<Book[]> {
    const rows = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .orderBy(desc(books.updatedAt));
    return rows.map((r) => toBook(r.book));
  }

  async get(userId: string, id: string): Promise<Book> {
    const [row] = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    return toBook(row.book);
  }

  // Bogen oprettes, når brugeren har valgt bogtype, så første trin er klaret.
  // Titlen er skabelonens navn på brugerens sprog, indtil den kan ændres.
  async create(userId: string, input: CreateBook): Promise<Book> {
    const template = getTemplate(input.templateId);
    return this.db.transaction(async (tx) => {
      const [profile] = await tx
        .select({ locale: profiles.locale })
        .from(profiles)
        .where(eq(profiles.id, userId));
      if (!profile) throw new NotFoundException();
      const [book] = await tx
        .insert(books)
        .values({
          creatorId: userId,
          title: template.name[profile.locale],
          template: template.id,
          language: profile.locale,
          setupStep: nextSetupStep('type'),
        })
        .returning();
      await tx.insert(bookAccess).values({ bookId: book!.id, userId, role: 'creator' });
      return toBook(book!);
    });
  }

  // Idempotent: et trin, der allerede er klaret, ændrer ikke noget, så
  // tilbage-knappen og dobbeltklik er ufarlige.
  async completeSetupStep(userId: string, id: string, step: SetupStep): Promise<Book> {
    const book = await this.get(userId, id);
    if (book.setupStep !== step) return book;
    const [row] = await this.db
      .update(books)
      .set({ setupStep: nextSetupStep(step) })
      .where(eq(books.id, id))
      .returning();
    return toBook(row!);
  }

  async enqueueWriting(userId: string, id: string): Promise<void> {
    const book = await this.get(userId, id);
    const template = getTemplate(book.templateId);
    await this.writingQueue.addBulk(
      template.chapters.map((chapter) => ({
        name: 'write-chapter',
        data: { bookId: book.id, chapterKey: chapter.key },
      })),
    );
    await this.db.update(books).set({ status: 'writing' }).where(eq(books.id, id));
  }
}
