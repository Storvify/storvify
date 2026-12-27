import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { books, creditEntries, deleteExpiredBooks, orders, profiles, refunds, type Db } from '@storvify/db';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdminOrdersService } from './admin-orders.service';
import { OrdersService } from './orders.service';

// Købene bevares, når bogen og kontoen slettes (docs/DOMAIN.md, "Sletning af
// en bog"), mod en rigtig Postgres i processen.
const BUYER = '00000000-0000-4000-8000-000000000001';
const DELETED = new Date('2026-01-01T00:00:00Z');
const CUTOFF = new Date('2026-02-01T00:00:00Z');

let db: Db;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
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
});

async function deletedBook() {
  const [book] = await db
    .insert(books)
    .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da', deletedAt: DELETED })
    .returning();
  return book!.id;
}

describe('køb efter sletning', () => {
  it('et betalt køb og dets refusion bliver, når bogen og kontoen slettes', async () => {
    const bookId = await deletedBook();
    const [paid] = await db
      .insert(orders)
      .values({ bookId, userId: BUYER, template: 'one-chapter', amount: 24900, currency: 'dkk', paidAt: DELETED })
      .returning();
    await db.insert(orders).values({ bookId, userId: BUYER, template: 'one-chapter' });
    await db.insert(refunds).values({
      orderId: paid!.id,
      amount: 24900,
      currency: 'dkk',
      reason: 'other',
      note: 'Fortrød købet',
      status: 'succeeded',
    });

    expect(await deleteExpiredBooks(db, CUTOFF)).toBe(1);
    // Kunden ser stadig købet, så længe kontoen findes.
    const mine = await new OrdersService(db).list(BUYER);
    expect(mine.orders).toMatchObject([{ id: paid!.id, refunded: 24900, book: { id: null, title: '' } }]);

    await db.execute(sql`delete from auth.users where id = ${BUYER}`);
    expect(await db.select().from(orders)).toMatchObject([
      { id: paid!.id, number: paid!.number, amount: 24900, template: 'one-chapter', bookId: null, userId: null },
    ]);
    expect(await db.select().from(refunds)).toHaveLength(1);
    // Admin ser stadig købet, nu uden kunde.
    const admin = await new AdminOrdersService(db).list({ q: `SV-${paid!.number}`, offset: 0 });
    expect(admin).toMatchObject({
      total: 1,
      items: [{ id: paid!.id, kind: 'book', template: 'one-chapter', amount: 24900, refunded: 24900, customer: null }],
    });
  });

  it('kredit reserveret til et ubetalt køb kommer tilbage, når bogen slettes', async () => {
    const bookId = await deletedBook();
    const [unpaid] = await db.insert(orders).values({ bookId, userId: BUYER }).returning();
    const [grant] = await db
      .insert(creditEntries)
      .values({ userId: BUYER, amount: 24900, currency: 'dkk', expiresOn: '2029-12-31' })
      .returning();
    await db
      .insert(creditEntries)
      .values({ userId: BUYER, amount: -24900, currency: 'dkk', grantId: grant!.id, orderId: unpaid!.id });

    await deleteExpiredBooks(db, CUTOFF);
    expect((await db.select().from(creditEntries)).map((entry) => entry.amount)).toEqual([24900]);
  });
});
