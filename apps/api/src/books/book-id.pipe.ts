import { Inject, Injectable, NotFoundException, type PipeTransform } from '@nestjs/common';
import { books, type Db } from '@storvify/db';
import { BookCodeSchema } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { DB } from '../db/db.module';

/**
 * `:id` i bogens ruter er bogens uuid eller dens korte kode (`/books/k7qm2xpa`).
 * Pipen giver altid uuid'en videre, så resten af api'en kun kender den.
 * Adgangen tjekkes stadig af den service, der henter bogen.
 */
@Injectable()
export class BookIdPipe implements PipeTransform<string, Promise<string>> {
  constructor(@Inject(DB) private readonly db: Db) {}

  async transform(value: string): Promise<string> {
    if (z.uuid().safeParse(value).success) return value;
    if (!BookCodeSchema.safeParse(value).success)
      throw new NotFoundException(`Book ${value} not found`);
    const [row] = await this.db.select({ id: books.id }).from(books).where(eq(books.code, value));
    if (!row) throw new NotFoundException(`Book ${value} not found`);
    return row.id;
  }
}
