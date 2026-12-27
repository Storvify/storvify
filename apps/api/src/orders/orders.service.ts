import { Inject, Injectable } from '@nestjs/common';
import { bookAccess, books, giftCards, orders, type Db } from '@storvify/db';
import type { Order, Orders } from '@storvify/shared';
import { and, eq, isNotNull } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { toGift, type PaidGift } from '../gifts/gifts.service';
import { refundTotals } from '../refunds/refund-totals';

type Paid = {
  id: string;
  number: number;
  paidAt: Date | null;
  amount: number | null;
  currency: string | null;
  paymentMethod: string | null;
  receiptUrl: string | null;
};

// Det, der er fælles for en bog og et gavekort. Kun betalte rækker kommer hertil.
function base(row: Paid, refunded = 0) {
  return {
    id: row.id,
    number: row.number,
    paidAt: row.paidAt!.toISOString(),
    amount: row.amount,
    currency: row.currency,
    paymentMethod: row.paymentMethod,
    receiptUrl: row.receiptUrl,
    refunded,
  };
}

/**
 * Ordrer og gaver (docs/DOMAIN.md): brugerens betalte køb, bøger og
 * gavekort i én liste, nyeste først. En afbrudt betaling vises ikke.
 */
@Injectable()
export class OrdersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(userId: string): Promise<Orders> {
    const [bookRows, giftRows] = await Promise.all([
      this.db
        .select({ order: orders, title: books.title, deletedAt: books.deletedAt, accessId: bookAccess.id })
        .from(orders)
        .leftJoin(books, eq(books.id, orders.bookId))
        .leftJoin(bookAccess, and(eq(bookAccess.bookId, orders.bookId), eq(bookAccess.userId, userId)))
        .where(and(eq(orders.userId, userId), isNotNull(orders.paidAt))),
      this.db
        .select()
        .from(giftCards)
        .where(and(eq(giftCards.purchaserId, userId), isNotNull(giftCards.paidAt))) as Promise<PaidGift[]>,
    ]);
    // Kun det, Stripe har sendt tilbage (docs/DOMAIN.md, "Refusion").
    const [bookRefunds, giftRefunds] = await Promise.all([
      refundTotals(this.db, 'book', bookRows.map(({ order }) => order.id)),
      refundTotals(this.db, 'gift', giftRows.map((row) => row.id)),
    ]);
    const list: Order[] = [
      ...bookRows.map(({ order, title, deletedAt, accessId }): Order => ({
        ...base(order, bookRefunds.get(order.id)?.succeeded),
        kind: 'book',
        // En slettet bog kan ikke åbnes, og det kan en, man har betalt for en
        // anden, heller ikke, men købet står der stadig.
        // Titlen er tom, når bogen er slettet helt.
        book: { id: deletedAt || !accessId ? null : order.bookId, title: title ?? '' },
      })),
      ...giftRows.map((row): Order => ({ ...base(row, giftRefunds.get(row.id)?.succeeded), kind: 'gift', gift: toGift(row) })),
    ];
    return { orders: list.sort((a, b) => b.paidAt.localeCompare(a.paidAt)) };
  }
}
