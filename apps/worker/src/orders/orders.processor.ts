import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { books, orders, profiles, type Db } from '@storvify/db';
import { bookPages, JOB_NAMES, orderMail, OrderPaidJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { sendMail } from '../mail/mail';
import { userEmail } from '../supabase/supabase';

/**
 * Ordrebekræftelsen, når en bog er betalt (docs/DOMAIN.md, "Smagsprøve og
 * betaling"). Api'en lægger jobbet, både når Stripe har betalt og når
 * kreditten betalte det hele. Fejler afsendelsen, kastes der, så BullMQ
 * prøver igen.
 */
@Processor(QUEUES.orders)
export class OrdersProcessor extends WorkerHost {
  private readonly logger = new Logger(OrdersProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== JOB_NAMES.orderPaid) return;
    const { orderId } = OrderPaidJobSchema.parse(job.data);
    const [row] = await this.db
      .select({
        userId: orders.userId,
        bookId: orders.bookId,
        number: orders.number,
        amount: orders.amount,
        currency: orders.currency,
        withdrawalWaivedAt: orders.withdrawalWaivedAt,
        title: books.title,
        template: books.template,
        extraPages: books.extraPages,
        name: profiles.name,
        locale: profiles.locale,
      })
      .from(orders)
      .innerJoin(books, eq(books.id, orders.bookId))
      .innerJoin(profiles, eq(profiles.id, orders.userId))
      .where(eq(orders.id, orderId));
    if (!row) return;

    const { email, reason } = await userEmail(row.userId);
    if (!email) throw new Error(`No email for order ${orderId}: ${reason}`);

    const mail = orderMail({
      locale: row.locale,
      name: row.name,
      title: row.title,
      number: row.number,
      pages: bookPages(row.template, row.extraPages),
      amount: row.amount ?? 0,
      currency: row.currency ?? 'dkk',
      withdrawalWaivedAt: row.withdrawalWaivedAt,
      url: `${ENV.APP_URL}/books/${row.bookId}`,
    });
    if (!(await sendMail({ to: email, from: 'noreply', ...mail }))) throw new Error(`Order mail ${orderId} was not sent`);
    this.logger.log(`Sent the order confirmation for order ${orderId}`);
  }
}
