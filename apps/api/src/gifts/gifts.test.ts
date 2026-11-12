import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { books, giftCards, profiles, type Db } from '@storvify/db';
import { giftToday } from '@storvify/shared';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { ConflictException, GoneException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import type { SampleService } from '../sample/sample.service';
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
  gifts = new GiftsService(db, { bookPrice: async () => ({ amount: 49900, currency: 'dkk' }) } as unknown as SampleService, queue as never);
  booksService = new BooksService(db, {} as never);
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

  it('en gave kan kun indløses af én konto', async () => {
    const code = await gift();
    await gifts.redeem(RECIPIENT, code);
    await expect(gifts.redeem(OTHER, code)).rejects.toThrow('already redeemed');
    // Den, der har indløst den, kan godt gøre det igen uden at noget ændrer sig.
    expect((await gifts.redeem(RECIPIENT, code)).redeemed).toBe('byYou');
    expect((await gifts.preview(OTHER, code)).redeemed).toBe('byOther');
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
