import { Inject, Injectable } from '@nestjs/common';
import { books, orders, type Db } from '@storvify/db';
import type { BookOrders } from '@storvify/shared';
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { DB } from '../db/db.module';

/**
 * Brugerens betalte køb af bøger til "Ordrer og gaver" (docs/DOMAIN.md,
 * "Smagsprøve og betaling"). Kun læsning: rækkerne skrives af købet og
 * Stripe-webhooken. Købte gavekort hentes med gaverne (`/gifts`).
 */
@Injectable()
export class OrdersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(userId: string): Promise<BookOrders> {
    const rows = await this.db
      .select({
        id: orders.id,
        bookId: orders.bookId,
        title: books.title,
        deletedAt: books.deletedAt,
        amount: orders.amount,
        currency: orders.currency,
        paidAt: orders.paidAt,
      })
      .from(orders)
      .innerJoin(books, eq(books.id, orders.bookId))
      .where(and(eq(orders.userId, userId), isNotNull(orders.paidAt)))
      .orderBy(desc(orders.paidAt));
    return {
      orders: rows.map((row) => ({
        id: row.id,
        // En slettet bog kan ikke åbnes, men købet står der stadig.
        bookId: row.deletedAt ? null : row.bookId,
        title: row.title,
        paid: row.amount != null && row.currency ? { amount: row.amount, currency: row.currency } : null,
        paidAt: row.paidAt!.toISOString(),
      })),
    };
  }
}
