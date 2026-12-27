import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { aiUsage, books, creditEntries, giftCards, orders, profiles, refunds, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { CostsService } from './costs.service';

// Omkostninger og dækningsbidrag i admin (#107) mod en rigtig Postgres i processen.
const BUYER = '00000000-0000-4000-8000-000000000002';

let db: Db;
let costs: CostsService;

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
    insert into auth.users (id, email) values ('${BUYER}', 'sofie@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values({ id: BUYER, name: 'Sofie Hansen' });
  costs = new CostsService(db);
});

const book = async (paid: boolean, usd: string) => {
  const [row] = await db
    .insert(books)
    .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da', paidAt: paid ? new Date() : null })
    .returning();
  await db.insert(aiUsage).values({ bookId: row!.id, step: 'chapter', model: 'm', inputTokens: 1, outputTokens: 1, cost: usd });
  return row!.id;
};

// Bogen betalt med kredit fra et gavekort og resten i Stripe.
const payWithGift = async (bookId: string, stripe: number, gift: { amount: number | null; credit: number }) => {
  const [order] = await db
    .insert(orders)
    .values({ bookId, userId: BUYER, stripeSessionId: stripe ? `cs_${bookId}` : null, paidAt: new Date(), amount: stripe, currency: 'dkk' })
    .returning();
  const [card] = await db
    .insert(giftCards)
    .values({
      code: `CODE${bookId.slice(0, 8).toUpperCase()}`,
      stripeSessionId: gift.amount === null ? null : `cs_gift_${bookId}`,
      amount: gift.amount,
      currency: gift.amount === null ? null : 'dkk',
      issueReason: gift.amount === null ? 'compensation' : null,
      paidAt: new Date(),
      recipientName: 'Mor',
      fromName: 'Sofie',
      locale: 'da',
      deliverOn: '2026-12-24',
      delivery: 'print',
    })
    .returning();
  const [grant] = await db
    .insert(creditEntries)
    .values({ userId: BUYER, amount: gift.credit, currency: 'dkk', expiresOn: '2027-12-31', giftCardId: card!.id })
    .returning();
  await db
    .insert(creditEntries)
    .values({ userId: BUYER, amount: -gift.credit, currency: 'dkk', grantId: grant!.id, orderId: order!.id });
};

describe('omkostninger pr. bog', () => {
  it('kredit fra et købt gavekort er omsætning, kredit fra et udstedt er ikke', async () => {
    const bought = await book(true, '2');
    await payWithGift(bought, 20000, { amount: 29900, credit: 29900 });
    const issued = await book(true, '1');
    await payWithGift(issued, 0, { amount: null, credit: 49900 });

    const report = await costs.report();

    // 200 kr. i Stripe: 160 kr. uden moms minus 1,5 % + 1,80 kr. = 155,20 kr.
    // 299 kr. fra gavekortet: 239,20 kr. minus 6,285 kr. = 232,92 kr. $2 = 13,60 kr.
    expect(report.perBook.books).toBe(2);
    expect(report.losses).toEqual([
      expect.objectContaining({ bookId: issued, paid: 0, net: 0, cost: 680, margin: -680 }),
    ]);
    expect(report.perBook.margin).toBe(Math.round((15520 + 23292 - 1360 - 680) / 2));
  });

  it('butikken tager 10 % af det, kunden ender med at betale i appen', async () => {
    const bookId = await book(true, '1');
    const [order] = await db
      .insert(orders)
      .values({ bookId, userId: BUYER, store: 'apple', paidAt: new Date(), amount: 24900, currency: 'dkk' })
      .returning();
    await db.insert(refunds).values({
      orderId: order!.id, amount: 10000, currency: 'dkk', reason: 'other', note: '', status: 'succeeded', succeededAt: new Date(),
    });

    const report = await costs.report();

    // 249 kr.: 199,20 kr. uden moms minus 5,535 kr. til Stripe = 193,67 kr.
    // Refusionen er 80 kr. uden moms, og Apple får 10 % af de 149 kr., der er tilbage.
    expect(report.perBook.net).toBe(19367 - 8000 - 1490);
  });

  it('bøger, der aldrig blev købt, og kald uden bog står som spild i måneden', async () => {
    await book(false, '3');
    await db.insert(aiUsage).values({ bookId: null, step: 'social_drafts', model: 'm', inputTokens: 1, outputTokens: 1, cost: '0.5' });

    const now = (await costs.report()).months.at(-1)!;

    expect(now).toMatchObject({ books: 0, waste: 2040, noBook: 340, result: -2380 });
  });

  it('forbrug og køb før startdatoen tæller ikke med', async () => {
    const before = new Date('2026-01-15T12:00:00Z');
    const old = await book(true, '2');
    await db.update(books).set({ paidAt: before });
    await db.update(aiUsage).set({ createdAt: before });
    await db.insert(aiUsage).values({ bookId: null, step: 'social_drafts', model: 'm', inputTokens: 1, outputTokens: 1, cost: '1', createdAt: before });
    await book(true, '1');
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });

    await costs.setCountsFrom(BUYER, { countsFrom: today });
    const report = await costs.report();

    expect(report.countsFrom).toBe(today);
    expect(report.perBook).toMatchObject({ books: 1, cost: 680 });
    expect(report.losses.map((row) => row.bookId)).not.toContain(old);
    expect(report.months.map((row) => row.month)).toEqual([today.slice(0, 7)]);
    expect(report.months.reduce((acc, row) => acc + row.waste + row.noBook, 0)).toBe(0);
  });
});
