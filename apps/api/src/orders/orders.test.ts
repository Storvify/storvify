import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { books, orders, profiles, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { OrdersService } from './orders.service';

// "Ordrer og gaver" mod en rigtig Postgres i processen. Købene lægges direkte
// i tabellen, som webhooken ville have efterladt dem.
const BUYER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';

let db: Db;
let service: OrdersService;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${BUYER}', 'b@example.com'), ('${OTHER}', 'o@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([{ id: BUYER }, { id: OTHER }]);
  service = new OrdersService(db);
});

async function order(userId: string, title: string, paidAt: Date | null) {
  const [book] = await db
    .insert(books)
    .values({ creatorId: userId, title, template: 'one-chapter', language: 'da' })
    .returning({ id: books.id });
  await db.insert(orders).values({
    bookId: book!.id,
    userId,
    stripeSessionId: `cs_${title}`,
    amount: paidAt ? 49900 : null,
    currency: paidAt ? 'dkk' : null,
    paidAt,
  });
}

describe('ordrer', () => {
  it('viser kun brugerens egne betalte køb, med det beløb Stripe opkrævede', async () => {
    await order(BUYER, 'Mors historie', new Date('2026-11-01T10:00:00Z'));
    await order(BUYER, 'Ikke betalt', null);
    await order(OTHER, 'En andens bog', new Date('2026-11-02T10:00:00Z'));

    const { orders: list } = await service.list(BUYER);
    expect(list.map((o) => o.title)).toEqual(['Mors historie']);
    expect(list[0]!.paid).toEqual({ amount: 49900, currency: 'dkk' });
  });
});
