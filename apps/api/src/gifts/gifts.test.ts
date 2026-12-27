import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookAccess, books, creditEntries, giftCards, orders, profiles, type Db } from '@storvify/db';
import { giftToday } from '@storvify/shared';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { ConflictException, GoneException, NotFoundException } from '@nestjs/common';
import { eq, isNotNull, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { creditBalance, creditBalances, grantGiftCredit, linkGiftsToBook, releaseCredit, reserveCredit } from '../credits/credits';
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

const BASE = { amount: 49900, currency: 'dkk' };

let db: Db;
let gifts: GiftsService;
let booksService: BooksService;
let queue: { add: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, last_sign_in_at timestamptz, is_anonymous boolean, raw_app_meta_data jsonb);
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
  gifts = new GiftsService(db, { basePrice: async () => ({ amount: 49900, currency: 'dkk' }) } as unknown as SampleService, queue as never, {} as never);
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

// En ordre på en ny bog, som kreditten kan reserveres til.
async function newOrder(userId: string) {
  const book = await booksService.create(userId, { templateId: 'one-chapter' });
  const [order] = await db.insert(orders).values({ bookId: book.id, userId }).returning({ id: orders.id });
  return { bookId: book.id, orderId: order!.id };
}

function reserve(orderId: string, max: number) {
  return db.transaction((tx) => reserveCredit(tx, RECIPIENT, orderId, 'dkk', max));
}

describe('kredit', () => {
  it('en indløst gave giver kredit for det, køberen betalte, og en udstedt gave grundprisen plus siderne', async () => {
    const code = await gift();
    await db.update(giftCards).set({ amount: 29800, currency: 'dkk' }).where(eq(giftCards.code, code));
    await gifts.redeem(RECIPIENT, code);
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(29800);

    await db.insert(giftCards).values({
      code: 'ISSUEDCODE23',
      issueReason: 'compensation',
      paidAt: new Date(),
      extraPages: 10,
      recipientName: 'Mor',
      fromName: 'Storvify',
      locale: 'da',
      deliverOn: '2026-12-24',
    });
    await gifts.redeem(RECIPIENT, 'ISSUEDCODE23');
    // Grundprisen i testen er 499 kr., og 10 sider mere koster 49 kr.
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(29800 + 49900 + 4900);
  });

  it('en sendt gave ligger på kontoen med samme bekræftede mail uden kode, uanset store og små bogstaver', async () => {
    const code = await gift({ recipientEmail: ' R@Example.com' });
    await db.update(giftCards).set({ sentAt: new Date() }).where(eq(giftCards.code, code));
    // Ubekræftet mail: ingen gave.
    expect(await grantGiftCredit(db, RECIPIENT, BASE)).toEqual([]);
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(0);

    await db.execute(sql`update auth.users set email_confirmed_at = now() where id = ${RECIPIENT}`);
    expect(await grantGiftCredit(db, RECIPIENT, BASE)).toHaveLength(1);
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(49900);
    expect((await gifts.preview(RECIPIENT, code)).redeemed).toBe('byYou');
  });

  it('en ny bog er ikke betalt, fordi brugeren har kredit', async () => {
    await gifts.redeem(RECIPIENT, await gift());
    const book = await booksService.create(RECIPIENT, { templateId: 'one-chapter' });
    const [row] = await db.select({ paidAt: books.paidAt }).from(books).where(eq(books.id, book.id));
    expect(row!.paidAt).toBeNull();
  });

  it('et køb bruger aldrig mere kredit end saldoen, og to køb kan ikke bruge den samme', async () => {
    await gifts.redeem(RECIPIENT, await gift());
    const first = await newOrder(RECIPIENT);
    const second = await newOrder(RECIPIENT);
    expect(await reserve(first.orderId, 30000)).toBe(30000);
    expect(await reserve(second.orderId, 30000)).toBe(19900);
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(0);
  });

  it('kreditten, admin og profilmenuen viser, er hver brugers egen minus det reserverede', async () => {
    await gifts.redeem(RECIPIENT, await gift());
    const { orderId } = await newOrder(RECIPIENT);
    await reserve(orderId, 20000);
    const balances = await creditBalances(db, [RECIPIENT, OTHER]);
    expect(balances.get(RECIPIENT)).toEqual([{ amount: 29900, currency: 'dkk' }]);
    expect(balances.get(OTHER)).toBeUndefined();
  });

  it('et køb, der ikke blev betalt, giver kreditten tilbage', async () => {
    await gifts.redeem(RECIPIENT, await gift());
    const { orderId } = await newOrder(RECIPIENT);
    await reserve(orderId, 20000);
    await releaseCredit(db, orderId);
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(49900);
  });

  it('kredit fra en gave betalt for mere end tre år siden kan ikke bruges', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    await db
      .update(creditEntries)
      .set({ expiresOn: '2020-01-01' })
      .where(isNotNull(creditEntries.giftCardId));
    expect(await creditBalance(db, RECIPIENT, 'dkk')).toBe(0);
  });

  it('køberen af gaven får adgang til bogen, kreditten betalte, men ser den først, når den er færdig', async () => {
    await gifts.redeem(RECIPIENT, await gift());
    const { bookId, orderId } = await newOrder(RECIPIENT);
    await db.transaction(async (tx) => {
      await reserveCredit(tx, RECIPIENT, orderId, 'dkk', 49900);
      await linkGiftsToBook(tx, orderId, bookId, RECIPIENT);
    });

    const access = await db.select().from(bookAccess).where(eq(bookAccess.bookId, bookId));
    expect(access.map((a) => [a.userId, a.role]).sort()).toEqual(
      [
        [BUYER, 'recipient'],
        [RECIPIENT, 'creator'],
      ].sort(),
    );
    expect(await booksService.list(BUYER)).toEqual([]);
  });
});

describe('gavebeviser', () => {
  it('en gave kan kun indløses af én konto', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    await expect(gifts.redeem(OTHER, code)).rejects.toThrow('already redeemed');
    // Den, der har indløst den, kan godt gøre det igen uden at noget ændrer sig.
    expect((await gifts.redeem(RECIPIENT, code)).redeemed).toBe('byYou');
    expect((await gifts.preview(OTHER, code)).redeemed).toBe('byOther');
  });

  it('en indløst gave kan ikke bruges igen, når kontoen, der indløste den, er slettet', async () => {
    const code = await gift({ recipientEmail: 'r@example.com' });
    await db.update(giftCards).set({ sentAt: new Date() }).where(eq(giftCards.code, code));
    await gifts.redeem(RECIPIENT, code);
    await db.execute(sql`delete from auth.users where id = ${RECIPIENT}`);

    expect((await gifts.publicPreview('1.2.3.4', code)).state).toBe('redeemed');
    await expect(gifts.redeem(OTHER, code)).rejects.toBeInstanceOf(ConflictException);
    // En ny konto med samme mail får den heller ikke af sig selv.
    await db.execute(sql`update auth.users set email = 'r@example.com', email_confirmed_at = now() where id = ${OTHER}`);
    expect(await grantGiftCredit(db, OTHER, BASE)).toEqual([]);
  });

  it('advarer, når en mail-gave åbnes af en konto med en anden mail', async () => {
    const code = await gift({ recipientEmail: 'Mor@Example.com' });
    expect((await gifts.preview(OTHER, code, 'o@example.com')).sentToOtherEmail).toBe(true);
    expect((await gifts.preview(RECIPIENT, code, 'mor@example.com')).sentToOtherEmail).toBe(false);
  });

  it('viser adressen, gaven blev mailet til, og om den har en konto', async () => {
    const code = await gift({ recipientEmail: 'Mor@Example.com' });
    expect(await gifts.preview(OTHER, code, 'o@example.com')).toMatchObject({
      sentTo: 'Mor@Example.com',
      sentToHasAccount: false,
    });
    await db.update(giftCards).set({ recipientEmail: 'R@example.com' }).where(eq(giftCards.code, code));
    expect(await gifts.preview(OTHER, code, 'o@example.com')).toMatchObject({
      sentTo: 'R@example.com',
      sentToHasAccount: true,
    });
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

  it('modtageren ser den indløste gave under Gaver med den kredit, der er tilbage', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    const { orderId } = await newOrder(RECIPIENT);
    await reserve(orderId, 10000);
    expect((await gifts.list(RECIPIENT)).received).toEqual([
      expect.objectContaining({ code, fromName: 'Sofie', left: { amount: 39900, currency: 'dkk' } }),
    ]);
    // Køberen har ikke fået den.
    expect((await gifts.list(BUYER)).received).toEqual([]);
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

  it('køberen kan ikke rette hilsenen på en udløbet print-gave', async () => {
    await gift({ delivery: 'print', recipientEmail: null, paidAt: new Date('2020-01-01T10:00:00Z') });
    const [row] = await db.select().from(giftCards);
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
