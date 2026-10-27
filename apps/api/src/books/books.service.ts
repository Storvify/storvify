import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { getTemplate } from '@storvify/prompts';
import { QUEUES, type Book, type CreateBook, type WriteChapterJob } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';

// TODO: Erstat in-memory lager med Supabase (Postgres) når skemaet er på plads.
@Injectable()
export class BooksService {
  private readonly books = new Map<string, Book>();

  constructor(@InjectQueue(QUEUES.writing) private readonly writingQueue: Queue<WriteChapterJob>) {}

  list(): Book[] {
    return [...this.books.values()];
  }

  get(id: string): Book {
    const book = this.books.get(id);
    if (!book) throw new NotFoundException(`Book ${id} not found`);
    return book;
  }

  create(input: CreateBook): Book {
    const now = new Date().toISOString();
    const book: Book = { id: randomUUID(), status: 'draft', createdAt: now, updatedAt: now, ...input };
    this.books.set(book.id, book);
    return book;
  }

  async enqueueWriting(id: string): Promise<void> {
    const book = this.get(id);
    const template = getTemplate(book.templateId);
    await this.writingQueue.addBulk(
      template.chapters.map((chapter) => ({
        name: 'write-chapter',
        data: { bookId: book.id, chapterKey: chapter.key },
      })),
    );
    this.books.set(id, { ...book, status: 'writing', updatedAt: new Date().toISOString() });
  }
}
