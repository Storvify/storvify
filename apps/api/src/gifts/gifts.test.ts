import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { books, giftCards, profiles, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { eq } from 'drizzle-orm';
import {
  CreateGiftSchema,
  formatGiftCode,
  GiftCodeSchema,
  giftExpiresOn,
  isGiftSendTime,
} from '@storvify/shared';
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
  gifts = new GiftsService(db, {} as SampleService);
  booksService = new BooksService(db, {} as never);
});

async function gift(paid = true) {
  const code = paid ? 'PAIDCODE2345' : 'UNPAIDCODE23';
  await db.insert(giftCards).values({
    code,
    purchaserId: BUYER,
    stripeSessionId: `cs_${code}`,
    paidAt: paid ? new Date() : null,
    recipientName: 'Mor',
    recipientEmail: 'mor@example.com',
    fromName: 'Sofie',
    message: null,
    locale: 'da',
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
    const code = await gift(false);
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
});

describe('gavekodens format og gyldighed', () => {
  it('læser en kode skrevet af fra kortet', () => {
    expect(GiftCodeSchema.parse(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345');
  });

  it('viser koden i grupper af fire', () => {
    expect(formatGiftCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
  });

  it('udløber tre år efter betalingen, regnet i dansk tid', () => {
    expect(giftExpiresOn(new Date('2026-12-31T23:30:00Z'))).toBe('2030-01-01');
  });

  it('sender gavemails fra kl. 8 dansk tid', () => {
    expect(isGiftSendTime(new Date('2026-12-24T06:59:00Z'))).toBe(false); // 07:59 i København
    expect(isGiftSendTime(new Date('2026-12-24T07:00:00Z'))).toBe(true);
  });

  it('kræver modtagerens mail, når gaven sendes på mail', () => {
    const base = {
      recipientName: 'Karen',
      fromName: 'Mette',
      message: null,
      deliverOn: '2026-12-24',
      copyToBuyer: false,
    };
    expect(CreateGiftSchema.safeParse({ ...base, delivery: 'email', recipientEmail: null }).success).toBe(false);
    expect(CreateGiftSchema.safeParse({ ...base, delivery: 'print', recipientEmail: null }).success).toBe(true);
  });
});
