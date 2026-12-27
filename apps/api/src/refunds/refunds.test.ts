import { PGlite } from '@electric-sql/pglite';
import { BadRequestException, ConflictException, ForbiddenException, GoneException } from '@nestjs/common';
import * as schema from '@storvify/db';
import { books, creditEntries, giftCards, orders, profiles, refunds, storeReports, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GiftsService } from '../gifts/gifts.service';
import { OrdersService } from '../orders/orders.service';
import type { SampleService } from '../sample/sample.service';
import { RefundsService } from './refunds.service';

// Refusion af køb i admin (#86) mod en rigtig Postgres i processen og en falsk Stripe.
vi.mock('varlock/env', () => ({ ENV: { STRIPE_SECRET_KEY: 'rk_test' } }));

const TOBIAS = '00000000-0000-4000-8000-000000000001';
const MARC = '00000000-0000-4000-8000-000000000004';
const BUYER = '00000000-0000-4000-8000-000000000002';
const RECIPIENT = '00000000-0000-4000-8000-000000000003';

let db: Db;
let service: RefundsService;
let stripe: {
  checkout: { sessions: { retrieve: ReturnType<typeof vi.fn>; list: ReturnType<typeof vi.fn> } };
  refunds: { create: ReturnType<typeof vi.fn>; list: ReturnType<typeof vi.fn> };
};

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (
      id uuid primary key, email text, email_confirmed_at timestamptz, last_sign_in_at timestamptz,
      is_anonymous boolean not null default false, raw_app_meta_data jsonb
    );
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users (id, email) values
      ('${TOBIAS}', 'tobias@storvify.com'), ('${MARC}', 'marc@storvify.com'),
      ('${BUYER}', 'sofie@example.com'), ('${RECIPIENT}', 'mor@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([
    { id: TOBIAS, name: 'Tobias' },
    { id: MARC, name: 'Marc' },
    { id: BUYER, name: 'Sofie Hansen' },
    { id: RECIPIENT, name: 'Mor' },
  ]);
  let next = 0;
  stripe = {
    checkout: {
      sessions: {
        retrieve: vi.fn(async (id: string) => ({ id, payment_intent: `pi_${id}` })),
        list: vi.fn(async ({ payment_intent }: { payment_intent: string }) => ({
          data: [{ id: payment_intent.replace(/^pi_/, '') }],
        })),
      },
    },
    refunds: {
      create: vi.fn(async (params: Stripe.RefundCreateParams) => stripeRefund({
        id: `re_${++next}`,
        status: 'pending',
        amount: params.amount!,
        payment_intent: params.payment_intent as string,
        metadata: params.metadata as Record<string, string>,
      })),
      list: vi.fn(),
    },
  };
  service = new RefundsService(db, stripe as unknown as Stripe);
});

const stripeRefund = (refund: Partial<Stripe.Refund>) =>
  ({ currency: 'dkk', metadata: {}, failure_reason: null, ...refund }) as Stripe.Refund;

// En bog købt for 299 kr. i Stripe, hvoraf 100 kr. var kredit fra et købt gavekort.
async function paidBook() {
  const [book] = await db
    .insert(books)
    .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da', paidAt: new Date() })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({ bookId: book!.id, userId: BUYER, stripeSessionId: 'cs_book', paidAt: new Date(), amount: 29900, currency: 'dkk' })
    .returning();
  const [grant] = await db
    .insert(creditEntries)
    .values({ userId: BUYER, amount: 10000, currency: 'dkk', expiresOn: '2029-12-31' })
    .returning();
  await db.insert(creditEntries).values({ userId: BUYER, amount: -10000, currency: 'dkk', grantId: grant!.id, orderId: order!.id });
  return { bookId: book!.id, orderId: order!.id };
}

async function boughtGift() {
  const [gift] = await db
    .insert(giftCards)
    .values({
      code: 'ABCDEFGHJKLM',
      purchaserId: BUYER,
      stripeSessionId: 'cs_gift',
      amount: 24900,
      currency: 'dkk',
      paidAt: new Date(),
      recipientName: 'Mor',
      fromName: 'Sofie',
      locale: 'da',
      deliverOn: '2026-12-24',
      delivery: 'print',
    })
    .returning();
  return gift!;
}

const full = (orderId: string) =>
  ({ target: { kind: 'book', id: orderId }, amount: 29900, reason: 'customer_request', note: 'Fortrød købet' }) as const;

describe('refusion', () => {
  it('en anmodning fra admin sender intet til Stripe, før en superadmin godkender den', async () => {
    const { orderId } = await paidBook();

    const requested = await service.request(TOBIAS, 'admin', full(orderId));
    expect(requested).toMatchObject({ status: 'requested', requestedBy: 'Tobias', full: true });
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    await expect(service.approve(TOBIAS, 'admin', requested.id)).rejects.toThrow(ForbiddenException);

    const approved = await service.approve(MARC, 'superadmin', requested.id);

    expect(approved).toMatchObject({ status: 'pending', decidedBy: 'Marc' });
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: 'pi_cs_book', amount: 29900, metadata: { refundId: requested.id } }),
      { idempotencyKey: `refund_${requested.id}` },
    );
  });

  it('webhooken to gange giver samme resultat: bogen låses, og kreditten kommer tilbage én gang', async () => {
    const { bookId, orderId } = await paidBook();
    const refund = await service.request(MARC, 'superadmin', full(orderId));
    const succeeded = stripeRefund({
      id: 're_1', status: 'succeeded', amount: 29900, payment_intent: 'pi_cs_book', metadata: { refundId: refund.id },
    });

    await service.sync(succeeded);
    await service.sync(succeeded);

    expect(await service.get(refund.id)).toMatchObject({ status: 'succeeded' });
    const [book] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, bookId));
    expect(book!.paidAt).toBeNull();
    const credit = await db.select().from(creditEntries).where(eq(creditEntries.userId, BUYER));
    expect(credit.map((entry) => entry.amount)).toEqual([10000]);
    const { orders: list } = await new OrdersService(db).list(BUYER);
    expect(list[0]).toMatchObject({ refunded: 29900 });
  });

  it('en delvis refusion låser ikke bogen', async () => {
    const { bookId, orderId } = await paidBook();
    const refund = await service.request(MARC, 'superadmin', { ...full(orderId), amount: 4900 });

    await service.sync(stripeRefund({ id: 're_1', status: 'succeeded', amount: 4900, metadata: { refundId: refund.id } }));

    const [book] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, bookId));
    expect(book!.paidAt).not.toBeNull();
    await expect(service.request(TOBIAS, 'admin', { ...full(orderId), amount: 25001 })).rejects.toThrow(BadRequestException);
  });

  it('kun én refusion ad gangen pr. køb', async () => {
    const { orderId } = await paidBook();
    await service.request(TOBIAS, 'admin', { ...full(orderId), amount: 1000 });

    await expect(service.request(TOBIAS, 'admin', { ...full(orderId), amount: 1000 })).rejects.toThrow(ConflictException);
  });

  it('et helt refunderet gavekort annulleres ved godkendelsen og kan ikke indløses', async () => {
    const gift = await boughtGift();
    const gifts = new GiftsService(
      db,
      { basePrice: async () => ({ amount: 24900, currency: 'dkk' }) } as unknown as SampleService,
      { add: vi.fn().mockResolvedValue(undefined) } as never,
      {} as never,
    );

    await service.request(MARC, 'superadmin', { target: { kind: 'gift', id: gift.id }, amount: 24900, reason: 'duplicate', note: 'Købt to gange' });

    await expect(gifts.redeem(RECIPIENT, gift.code)).rejects.toThrow(GoneException);
  });

  it('et indløst gavekort kan ikke refunderes', async () => {
    const gift = await boughtGift();
    await db.update(giftCards).set({ redeemedBy: RECIPIENT, redeemedAt: new Date() });

    await expect(
      service.request(TOBIAS, 'admin', { target: { kind: 'gift', id: gift.id }, amount: 24900, reason: 'other', note: 'x' }),
    ).rejects.toThrow(ConflictException);
  });

  it('afviser Stripe refusionen, står den som fejlet, og gavekortet gælder igen', async () => {
    const gift = await boughtGift();
    stripe.refunds.create.mockRejectedValueOnce(new Error('charge_already_refunded'));

    const refund = await service.request(MARC, 'superadmin', {
      target: { kind: 'gift', id: gift.id }, amount: 24900, reason: 'other', note: 'Prøve',
    });

    expect(refund).toMatchObject({ status: 'failed', failureReason: 'charge_already_refunded' });
    const [row] = await db.select({ cancelledAt: giftCards.cancelledAt }).from(giftCards);
    expect(row!.cancelledAt).toBeNull();
  });

  it('en refusion lavet i Stripe-dashboardet gemmes og låser bogen', async () => {
    const { bookId } = await paidBook();

    await service.sync(stripeRefund({ id: 're_dash', status: 'succeeded', amount: 29900, payment_intent: 'pi_cs_book' }));

    const [row] = await db.select().from(refunds);
    expect(row).toMatchObject({ status: 'succeeded', requestedBy: null, stripeRefundId: 're_dash' });
    const [book] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, bookId));
    expect(book!.paidAt).toBeNull();
  });

  // Et køb i mobilappen har en PaymentIntent og ingen Checkout-session.
  async function paidInApp() {
    const { bookId, orderId } = await paidBook();
    await db.update(orders).set({ stripeSessionId: null, stripePaymentIntentId: 'pi_app' }).where(eq(orders.id, orderId));
    await db.insert(storeReports).values({
      store: 'google', kind: 'purchase', status: 'sent', orderId, token: 'tok', amount: 29900,
      currency: 'dkk', occurredAt: new Date(), sendAfter: new Date(),
    });
    return { bookId, orderId };
  }

  it('et køb i mobilappen kan refunderes, og refusionen meldes til butikken én gang', async () => {
    const { bookId, orderId } = await paidInApp();

    const refund = await service.request(MARC, 'superadmin', full(orderId));
    expect(stripe.refunds.create.mock.calls[0]![0]).toMatchObject({ payment_intent: 'pi_app' });
    const succeeded = stripeRefund({ id: 're_1', status: 'succeeded', amount: 29900, metadata: { refundId: refund.id } });
    await service.sync(succeeded);
    await service.sync(succeeded);

    const [book] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, bookId));
    expect(book!.paidAt).toBeNull();
    const reports = await db.select().from(storeReports).where(eq(storeReports.kind, 'refund'));
    expect(reports).toMatchObject([{ amount: 29900, status: 'pending', refundId: refund.id }]);
  });

  it('en refusion af et app-køb lavet i Stripe-dashboardet gemmes og meldes til butikken', async () => {
    const { bookId, orderId } = await paidInApp();

    await service.sync(stripeRefund({ id: 're_dash', status: 'succeeded', amount: 29900, payment_intent: 'pi_app' }));

    expect(await db.select().from(refunds)).toMatchObject([{ orderId, status: 'succeeded', stripeRefundId: 're_dash' }]);
    const [book] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, bookId));
    expect(book!.paidAt).toBeNull();
    expect(await db.select().from(storeReports).where(eq(storeReports.kind, 'refund'))).toHaveLength(1);
  });
});
