import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { orders, profiles, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import { beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsService } from '../analytics/analytics.service';
import { BooksService } from '../books/books.service';
import { paymentPending } from './payment-pending';

// En betaling, Stripe har gennemført, før webhooken er kommet (docs/DOMAIN.md,
// "Smagsprøve og betaling"), mod en rigtig Postgres i processen. Stripe er
// en attrap, der kun kender sessionernes status.
const USER = '00000000-0000-4000-8000-000000000001';

let db: Db;
let booksService: BooksService;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, last_sign_in_at timestamptz, is_anonymous boolean, raw_app_meta_data jsonb);
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${USER}', 'u@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values({ id: USER });
  booksService = new BooksService(db, {} as never, new AnalyticsService(db, null));
});

const statuses: Record<string, Stripe.Checkout.Session.Status> = { cs_open: 'open', cs_done: 'complete' };
const stripe = {
  checkout: { sessions: { retrieve: async (id: string) => ({ status: statuses[id] }) } },
  paymentIntents: { retrieve: async () => ({ status: 'succeeded' }) },
} as unknown as Stripe;

describe('ventende betaling', () => {
  it('bogen venter, når Stripe har gennemført betalingen, til webhooken har markeret den betalt', async () => {
    const book = await booksService.create(USER, { templateId: 'one-chapter' });
    await db.insert(orders).values({ bookId: book.id, userId: USER, stripeSessionId: 'cs_open' });
    expect(await paymentPending(db, stripe, book.id)).toBe(false);

    await db.insert(orders).values({ bookId: book.id, userId: USER, stripeSessionId: 'cs_done' });
    expect(await paymentPending(db, stripe, book.id)).toBe(true);

    await db.update(orders).set({ paidAt: new Date() }).where(eq(orders.stripeSessionId, 'cs_done'));
    expect(await paymentPending(db, stripe, book.id)).toBe(false);
  });

  it('også en betaling i mobilappen venter på webhooken', async () => {
    const book = await booksService.create(USER, { templateId: 'one-chapter' });
    await db.insert(orders).values({ bookId: book.id, userId: USER, stripePaymentIntentId: 'pi_done' });
    expect(await paymentPending(db, stripe, book.id)).toBe(true);
  });
});
