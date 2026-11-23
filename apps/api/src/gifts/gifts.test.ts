import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookAccess, books, giftCards, orders, profiles, type Db } from '@storvify/db';
import { giftToday } from '@storvify/shared';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { ConflictException, GoneException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import type { SampleService } from '../sample/sample.service';
import { OrdersService } from '../orders/orders.service';
import { GiftsService } from './gifts.service';

// Reglerne for gavebeviser (docs/DOMAIN.md, "Gavekort") mod en rigtig
// Postgres i processen. Stripe kaldes ikke: gaverne lægges direkte i tabellen,
// som webhooken ville have efterladt dem.
vi.mock('varlock/env', () => ({ ENV: { STRIPE_SECRET_KEY: 'rk_test' } }));

const BUYER = '00000000-0000-4000-8000-000000000001';
const RECIPIENT = '00000000-0000-4000-8000-000000000002';
const OTHER = '00000000-0000-4000-8000-000000000003';

let db: Db;
let gifts: GiftsService;
let booksService: BooksService;
let queue: { add: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${BUYER}', 'b@example.com'), ('${RECIPIENT}', 'r@example.com'), ('${OTHER}', 'o@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([{ id: BUYER }, { id: RECIPIENT }, { id: OTHER }]);
  queue = { add: vi.fn().mockResolvedValue(undefined) };
  gifts = new GiftsService(db, { basePrice: async () => ({ amount: 49900, currency: 'dkk' }) } as unknown as SampleService, queue as never);
  booksService = new BooksService(db, {} as never, new AnalyticsService(db, null));
});

async function gift(
  options: { paid?: boolean; paidAt?: Date; delivery?: 'email' | 'print'; recipientEmail?: string | null; locale?: 'da' | 'en' } = {},
) {
  const { paid = true, delivery = 'email' } = options;
  const code = paid ? 'PAIDCODE2345' : 'UNPAIDCODE23';
  await db.insert(giftCards).values({
    code,
    purchaserId: BUYER,
    stripeSessionId: `cs_${code}`,
    paidAt: paid ? (options.paidAt ?? new Date()) : null,
    delivery,
    recipientName: 'Mor',
    recipientEmail: options.recipientEmail === undefined ? 'mor@example.com' : options.recipientEmail,
    fromName: 'Sofie',
    message: null,
    locale: options.locale ?? 'da',
    deliverOn: '2026-12-24',
  });
  return code;
}

async function newBookPaid(userId: string) {
  const book = await booksService.create(userId, { templateId: 'one-chapter' });
  const [row] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, book.id));
  return row!.paidAt !== null;
}

describe('gavebeviser', () => {
  it('en indløst gave betaler modtagerens næste nye bog, og kun den ene', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    expect(await newBookPaid(RECIPIENT)).toBe(true);
    expect(await newBookPaid(RECIPIENT)).toBe(false);
  });

  it('køberen får adgang til bogen, modtageren laver med gaven, men ser den først, når den er færdig', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    const book = await booksService.create(RECIPIENT, { templateId: 'one-chapter' });

    const access = await db.select().from(bookAccess).where(eq(bookAccess.bookId, book.id));
    expect(access.map((a) => [a.userId, a.role]).sort()).toEqual(
      [
        [BUYER, 'recipient'],
        [RECIPIENT, 'creator'],
      ].sort(),
    );
    expect(await booksService.list(BUYER)).toEqual([]);
  });

  it('gavens ekstra sider gør modtagerens bog længere', async () => {
    const code = await gift();
    await db.update(giftCards).set({ extraPages: 10 }).where(eq(giftCards.code, code));
    await gifts.redeem(RECIPIENT, code);
    const book = await booksService.create(RECIPIENT, { templateId: 'one-chapter' });
    expect(book.extraPages).toBe(10);
  });

  it('en gave kan kun indløses af én konto', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    await expect(gifts.redeem(OTHER, code)).rejects.toThrow('already redeemed');
    // Den, der har indløst den, kan godt gøre det igen uden at noget ændrer sig.
    expect((await gifts.redeem(RECIPIENT, code)).redeemed).toBe('byYou');
    expect((await gifts.preview(OTHER, code)).redeemed).toBe('byOther');
  });

  it('advarer, når en mail-gave åbnes af en konto med en anden mail', async () => {
    const code = await gift({ recipientEmail: 'Mor@Example.com' });
    expect((await gifts.preview(OTHER, code, 'o@example.com')).sentToOtherEmail).toBe(true);
    expect((await gifts.preview(RECIPIENT, code, 'mor@example.com')).sentToOtherEmail).toBe(false);
  });

  it('en ubetalt kode findes ikke', async () => {
    const code = await gift({ paid: false });
    await expect(gifts.preview(RECIPIENT, code)).rejects.toThrow('Unknown gift code');
  });

  it('for mange forkerte koder blokerer opslag for brugeren', async () => {
    const code = await gift();
    for (let i = 0; i < 10; i++) {
      await expect(gifts.preview(OTHER, 'WRONGCODE234')).rejects.toThrow('Unknown gift code');
    }
    await expect(gifts.preview(OTHER, code)).rejects.toThrow('Too many attempts');
    // Andre brugere rammes ikke.
    expect((await gifts.preview(RECIPIENT, code)).redeemed).toBe('no');
  });

  it('kan ikke indløse en gave betalt for mere end tre år siden', async () => {
    await gift({ paidAt: new Date('2022-01-01T12:00:00Z') });
    await expect(gifts.redeem(RECIPIENT, 'PAIDCODE2345')).rejects.toThrow(GoneException);
    expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).state).toBe('expired');
  });

  it('viser en gave uden login og siger, når den er indløst', async () => {
    await gift();
    expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).state).toBe('open');
    await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
    expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).state).toBe('redeemed');
  });

  it('viser gaven uden login på det sprog, den er købt på', async () => {
    await gift({ locale: 'en' });
    expect((await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345')).locale).toBe('en');
  });

  it('stopper gæt uden login efter 10 forkerte koder fra samme IP', async () => {
    for (let i = 0; i < 10; i++) {
      await expect(gifts.publicPreview('9.9.9.9', 'WRONGCODE234')).rejects.toThrow(NotFoundException);
    }
    await expect(gifts.publicPreview('9.9.9.9', 'WRONGCODE234')).rejects.toThrow(/Too many/);
  });

  it('viser en print-gave som aktiv, så snart den er betalt', async () => {
    await gift({ delivery: 'print', recipientEmail: null });
    expect((await gifts.list(BUYER)).gifts[0]!.status).toBe('sent');
  });

  it('beder workeren takke køberen, når gaven indløses første gang', async () => {
    await gift();
    await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
    await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
    expect(queue.add).toHaveBeenCalledTimes(1);
  });

  it('køberen kan flytte en planlagt gave, men ikke en der er sendt', async () => {
    await gift();
    const [row] = await db.select().from(giftCards);
    const nextWeek = giftToday(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    await gifts.updateDelivery(BUYER, row!.id, { deliverOn: nextWeek, deliverTime: '12:30' });
    const moved = (await gifts.list(BUYER)).gifts[0]!;
    expect([moved.deliverOn, moved.deliverTime]).toEqual([nextWeek, '12:30']);
    // Andre kan ikke se den.
    await expect(gifts.updateDelivery(OTHER, row!.id, { deliverOn: nextWeek, deliverTime: '12:30' })).rejects.toThrow(NotFoundException);
    await db.update(giftCards).set({ sentAt: new Date() });
    await expect(gifts.updateDelivery(BUYER, row!.id, { deliverOn: nextWeek, deliverTime: '09:00' })).rejects.toThrow(ConflictException);
  });

  it('køberen kan rette hilsenen på en print-gave, indtil den er indløst', async () => {
    await gift({ delivery: 'print', recipientEmail: null });
    const [row] = await db.select().from(giftCards);
    await gifts.updateGreeting(BUYER, row!.id, { fromName: 'Sofie og Jonas', message: 'Til lykke' });
    expect((await gifts.list(BUYER)).gifts[0]).toMatchObject({ fromName: 'Sofie og Jonas', message: 'Til lykke' });
    await expect(gifts.updateGreeting(OTHER, row!.id, { fromName: 'X', message: null })).rejects.toThrow(NotFoundException);
    await gifts.redeem(RECIPIENT, 'PAIDCODE2345');
    await expect(gifts.updateGreeting(BUYER, row!.id, { fromName: 'X', message: null })).rejects.toThrow(ConflictException);
  });

  it('en gave er åbnet, når modtageren ser den, men ikke når køberen gør', async () => {
    await gift();
    await gifts.preview(BUYER, 'PAIDCODE2345');
    expect((await gifts.list(BUYER)).gifts[0]!.openedAt).toBeNull();
    await gifts.preview(RECIPIENT, 'PAIDCODE2345');
    const opened = (await gifts.list(BUYER)).gifts[0]!.openedAt;
    expect(opened).not.toBeNull();
    // Første gang tæller; senere besøg flytter ikke tidspunktet.
    await gifts.publicPreview('1.2.3.4', 'PAIDCODE2345');
    expect((await gifts.list(BUYER)).gifts[0]!.openedAt).toBe(opened);
  });

  it('svarer på indløsningen, selvom køen til takkemailen ikke svarer', async () => {
    await gift();
    queue.add.mockReturnValue(new Promise(() => {}));
    const result = await Promise.race([
      gifts.redeem(RECIPIENT, 'PAIDCODE2345'),
      new Promise((resolve) => setTimeout(() => resolve('hang'), 500)),
    ]);
    expect(result).not.toBe('hang');
  });
});

// Ordrer og gaver (docs/DOMAIN.md) ligger her, så testene deler én Postgres i processen.
describe('ordrer og gaver', () => {
  it('viser kun brugerens betalte køb, bøger og gaver nyeste først, med hvert sit ordrenummer', async () => {
    const book = await booksService.create(BUYER, { templateId: 'one-chapter' });
    await db.insert(orders).values({
      bookId: book.id,
      userId: BUYER,
      stripeSessionId: 'cs_book',
      paidAt: new Date('2026-11-01T10:00:00Z'),
    });
    await gift({ paidAt: new Date('2026-11-02T10:00:00Z') });
    // En afbrudt betaling og en andens køb vises ikke.
    await gift({ paid: false });
    await db.insert(giftCards).values({
      code: 'OTHERCODE234',
      purchaserId: OTHER,
      stripeSessionId: 'cs_other',
      paidAt: new Date('2026-11-03T10:00:00Z'),
      recipientName: 'Far',
      fromName: 'Ole',
      locale: 'da',
      deliverOn: '2026-12-24',
    });

    const { orders: list } = await new OrdersService(db).list(BUYER);

    expect(list.map((order) => order.kind)).toEqual(['gift', 'book']);
    expect(list[1]).toMatchObject({ kind: 'book', book: { id: book.id } });
    // En slettet bog kan ikke åbnes, men købet står der stadig.
    await db.update(books).set({ deletedAt: new Date() }).where(eq(books.id, book.id));
    expect((await new OrdersService(db).list(BUYER)).orders[1]).toMatchObject({ kind: 'book', book: { id: null } });
    const numbers = list.map((order) => order.number);
    expect(new Set(numbers).size).toBe(2);
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(1001);
  });
});
