import { PGlite } from '@electric-sql/pglite';
import { ConflictException, ForbiddenException, GoneException, HttpException, NotFoundException } from '@nestjs/common';
import * as schema from '@storvify/db';
import { bookPayers, books, creditEntries, orders, profiles, type Db } from '@storvify/db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrevoService } from '../mail/brevo.service';
import { OrdersService } from '../orders/orders.service';
import { RefundsService } from '../refunds/refunds.service';
import { SampleService } from '../sample/sample.service';
import { PAYER_REQUESTS_PER_DAY, PayersService } from './payers.service';

// En voksen betaler (docs/DOMAIN.md), mod en rigtig Postgres i processen og
// en attrap af Stripe.
vi.mock('varlock/env', () => ({
  ENV: { APP_URL: 'http://app.test', STRIPE_PRICE_ID: 'price_1', STRIPE_WEBHOOK_SECRET: 'whsec_1' },
}));

const YOUNG = '00000000-0000-4000-8000-000000000001';
const ADULT = '00000000-0000-4000-8000-000000000002';
const OTHER = '00000000-0000-4000-8000-000000000003';
const year = new Date().getUTCFullYear();

let db: Db;
let payers: PayersService;
let sample: SampleService;
let bookId: string;
let sent: { to: string; body: string }[];

const create = vi.fn(async (params: { amount: number }) => ({ id: 'pi_1', client_secret: 'pi_1_secret', ...params }));
const expire = vi.fn(async () => ({}));
const stripe = {
  prices: { retrieve: async () => ({ unit_amount: 24900, currency: 'dkk' }) },
  paymentIntents: { create, retrieve: async () => ({ status: 'requires_payment_method', latest_charge: null }) },
  checkout: {
    sessions: {
      create: async (params: { return_url: string }) => ({ id: 'cs_1', client_secret: 'cs_1_secret', ...params }),
      retrieve: async (id: string) => ({ id, status: 'open' }),
      expire,
    },
  },
  webhooks: { constructEvent: (payload: Buffer) => JSON.parse(payload.toString()) },
} as unknown as Stripe;

beforeEach(async () => {
  vi.clearAllMocks();
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, last_sign_in_at timestamptz, is_anonymous boolean, raw_app_meta_data jsonb);
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users (id, email, email_confirmed_at) values
      ('${YOUNG}', 'ida@example.com', now()), ('${ADULT}', 'Far@example.com', now()), ('${OTHER}', 'faster@example.com', now());
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([
    { id: YOUNG, name: 'Ida', birthDate: `${year - 16}-01-01` },
    { id: ADULT, name: 'Jens', birthDate: `${year - 45}-01-01` },
    { id: OTHER, name: 'Lise', birthDate: `${year - 40}-01-01` },
  ]);
  const [book] = await db
    .insert(books)
    .values({ creatorId: YOUNG, title: 'Idas bog', template: 'one-chapter', language: 'da' })
    .returning();
  bookId = book!.id;

  const booksService = {
    getAsCreator: async (userId: string) => {
      if (userId !== YOUNG) throw new ForbiddenException();
      return { id: bookId, title: 'Idas bog', templateId: 'one-chapter', extraPages: 0, locale: 'da', progress: { stage: 'sample' } };
    },
    toldMinutesPerTopic: async () => [],
    continueWriting: vi.fn(),
  } as never;
  const queue = { add: vi.fn(async () => ({})) } as never;
  sample = new SampleService(
    db, booksService, queue, queue, queue, { start: vi.fn() } as never,
    new RefundsService(db, stripe), stripe, {} as never,
  );
  sent = [];
  const brevo = {
    send: async (mail: { to: string; body: string }) => {
      sent.push(mail);
      return 'id';
    },
  } as unknown as BrevoService;
  payers = new PayersService(db, booksService, sample, brevo, stripe);
});

const ask = (email = 'far@example.com') => payers.ask(YOUNG, bookId, { email, pages: 10 });
const token = (n = 0) => /\/pay\/([a-z0-9]{24})/.exec(sent[n]!.body)![1]!;
const input = { pages: 10, useCredit: false, waiveWithdrawal: true, store: 'apple', storeToken: 'tok' } as const;
const paid = () =>
  sample.webhook(
    Buffer.from(JSON.stringify({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_1', amount_received: 24900, currency: 'dkk', metadata: { extraPages: '0' } } },
    })),
    'sig',
  );

describe('en voksen betaler', () => {
  it('den voksne betaler, bogen låses op for den unge, og mailen slettes', async () => {
    await ask();
    expect(await payers.open(ADULT, token())).toEqual({ id: bookId });
    await sample.pay(ADULT, bookId, input);
    await paid();

    expect((await db.select().from(books))[0]!.paidAt).not.toBeNull();
    expect((await db.select().from(orders))[0]!.userId).toBe(ADULT);
    expect((await db.select().from(bookPayers))[0]!.email).toBeNull();
    expect((await payers.get(ADULT, bookId)).paid).toBe(true);
    expect((await payers.list(ADULT)).books).toEqual([]);
    await expect(sample.pay(ADULT, bookId, input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('køberen kan ikke åbne bogen, heller ikke fra sin ordre', async () => {
    await ask();
    await sample.pay(ADULT, bookId, input);
    await paid();

    await expect(sample.get(ADULT, bookId)).rejects.toBeInstanceOf(ForbiddenException);
    const { orders: list } = await new OrdersService(db).list(ADULT);
    expect(list[0]).toMatchObject({ kind: 'book', book: { id: null, title: 'Idas bog' } });
  });

  it('står hos den voksne med den mail, også før linket er åbnet, og ikke hos andre', async () => {
    await ask();
    expect((await payers.list(ADULT)).books).toMatchObject([{ id: bookId, fromName: 'Ida' }]);
    expect((await payers.list(OTHER)).books).toEqual([]);
    await expect(sample.pay(OTHER, bookId, input)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('linket gælder for den første konto, der åbner det', async () => {
    await ask();
    await payers.open(OTHER, token());
    await expect(payers.open(ADULT, token())).rejects.toBeInstanceOf(GoneException);
    expect((await payers.list(ADULT)).books).toEqual([]);
  });

  it('kun en voksen kan betale, og den unge kan ikke selv bruge linket', async () => {
    await ask();
    await expect(payers.open(YOUNG, token())).rejects.toBeInstanceOf(ConflictException);
    await db.update(profiles).set({ birthDate: `${year - 17}-01-01` }).where(eq(profiles.id, ADULT));
    await expect(payers.open(ADULT, token())).rejects.toBeInstanceOf(ForbiddenException);
    await expect(sample.pay(ADULT, bookId, input)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('den voksne betaler hele prisen for den valgte længde og bruger ikke sit gavekort', async () => {
    await db.insert(creditEntries).values({ userId: ADULT, amount: 24900, currency: 'dkk', expiresOn: '2099-12-31' });
    await ask();
    await sample.pay(ADULT, bookId, { ...input, pages: 40, useCredit: true });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ amount: 24900 }), expect.anything());
  });

  it('et køb, den unge har åbent på web, stoppes, når den voksne betaler', async () => {
    await sample.checkout(YOUNG, bookId, 'https://app', { pages: 10, embedded: true });
    await ask();
    await sample.pay(ADULT, bookId, input);
    expect(expire).toHaveBeenCalledWith('cs_1');
  });

  it('på web kommer den voksne tilbage til sin egen side', async () => {
    await ask();
    expect((await sample.checkout(ADULT, bookId, 'https://app', { embedded: true })).url).toBe(
      `https://app/books/${bookId}/pay?paid=1`,
    );
  });

  it('en ny, trukket eller afvist forespørgsel lukker for den gamle', async () => {
    await ask();
    await ask('faster@example.com');
    await expect(payers.open(ADULT, token(0))).rejects.toBeInstanceOf(NotFoundException);

    await payers.decline(OTHER, bookId);
    expect((await payers.current(YOUNG, bookId)).request).toMatchObject({ declined: true });
    expect((await payers.list(OTHER)).books).toEqual([]);

    await ask();
    expect(await payers.withdraw(YOUNG, bookId)).toEqual({ request: null });
    await expect(sample.pay(ADULT, bookId, input)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('der er et loft over, hvor mange mails en bruger kan sende i døgnet', async () => {
    for (let i = 0; i < PAYER_REQUESTS_PER_DAY; i++) await ask(`voksen${i}@example.com`);
    await expect(ask('en-mere@example.com')).rejects.toBeInstanceOf(HttpException);
    expect(sent).toHaveLength(PAYER_REQUESTS_PER_DAY);
  });
});
