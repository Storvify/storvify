import { PGlite } from '@electric-sql/pglite';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import * as schema from '@storvify/db';
import { books, creditEntries, orders, profiles, storeReports, type Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { creditBalance } from '../credits/credits';
import { RefundsService } from '../refunds/refunds.service';
import { releaseStaleIntents } from './payment-intents';
import { SampleService } from './sample.service';

// Køb i mobilappen med Stripes ark (docs/DOMAIN.md, "Smagsprøve og
// betaling"), mod en rigtig Postgres i processen og en attrap af Stripe.
vi.mock('varlock/env', () => ({
  ENV: { STRIPE_PRICE_ID: 'price_1', STRIPE_WEBHOOK_SECRET: 'whsec_1' },
}));

const USER = '00000000-0000-4000-8000-000000000001';

let db: Db;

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
});

// Stripe som attrap, der husker betalingernes status.
const intents = new Map<string, { id: string; status: string; amount: number }>();
const stripe = {
  prices: { retrieve: async () => ({ unit_amount: 24900, currency: 'dkk' }) },
  paymentIntents: {
    create: vi.fn(async (params: { amount: number }) => {
      const id = `pi_${intents.size + 1}`;
      intents.set(id, { id, status: 'requires_payment_method', amount: params.amount });
      return { id, client_secret: `${id}_secret` };
    }),
    retrieve: async (id: string) => ({
      ...intents.get(id)!,
      latest_charge: { payment_method_details: { type: 'mobilepay' }, receipt_url: null },
    }),
    cancel: async (id: string) => {
      intents.get(id)!.status = 'canceled';
    },
  },
  coupons: { create: async () => ({ id: 'coupon_1' }) },
  checkout: {
    sessions: {
      create: async () => ({ id: 'cs_1', client_secret: 'cs_1_secret' }),
      retrieve: async (id: string) => ({ id, status: 'open' }),
      expire: async () => ({}),
    },
  },
  // Signaturen er Stripes ansvar; testen sender hændelsen direkte.
  webhooks: { constructEvent: (payload: Buffer) => JSON.parse(payload.toString()) },
} as unknown as Stripe;

const continueWriting = vi.fn();
let bookId: string;
let service: SampleService;

async function setup() {
  intents.clear();
  const queue = { add: vi.fn(async () => ({})) } as never;
  const [book] = await db
    .insert(books)
    .values({ creatorId: USER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
    .returning();
  bookId = book!.id;
  const booksService = {
    getAsCreator: async () => ({
      id: bookId, templateId: 'one-chapter', extraPages: 0, locale: 'da', progress: { stage: 'sample' },
    }),
    toldMinutesPerTopic: async () => [],
    continueWriting,
  } as never;
  service = new SampleService(
    db, booksService, queue, queue, queue, { start: vi.fn() } as never,
    new RefundsService(db, stripe), stripe, {} as never,
  );
}

const input = {
  pages: 10, useCredit: false, waiveWithdrawal: true, store: 'google', storeToken: 'tok_1',
} as const;
const event = (type: string, id: string) =>
  service.webhook(
    Buffer.from(JSON.stringify({
      type,
      data: { object: { id, amount: 24900, amount_received: 24900, currency: 'dkk', metadata: { extraPages: '0' } } },
    })),
    'sig',
  );
const credit = (amount: number) =>
  db.insert(creditEntries).values({ userId: USER, amount, currency: 'dkk', expiresOn: '2029-12-31' });

describe('køb i mobilappen', () => {
  beforeEach(setup);

  it('kun webhooken markerer bogen betalt, og salget meldes én gang', async () => {
    const payment = await service.pay(USER, bookId, input);
    expect(payment).toEqual({ paid: false, clientSecret: 'pi_1_secret' });
    expect((await db.select().from(books))[0]!.paidAt).toBeNull();

    await event('payment_intent.succeeded', 'pi_1');
    await event('payment_intent.succeeded', 'pi_1');

    expect((await db.select().from(books))[0]!.paidAt).not.toBeNull();
    expect((await db.select().from(orders))[0]).toMatchObject({ amount: 24900, paymentMethod: 'mobilepay' });
    expect(await db.select().from(storeReports)).toMatchObject([
      { kind: 'purchase', store: 'google', token: 'tok_1', amount: 24900 },
    ]);
  });

  it('gavekortet trækkes fra, og kun resten betales', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    expect(intents.get('pi_1')!.amount).toBe(14900);
  });

  it('under 18 på iPhone kan kun købe med et gavekort, der dækker det hele', async () => {
    const year = new Date().getUTCFullYear();
    await db.update(profiles).set({ birthDate: `${year - 16}-01-01` });
    await credit(10000);
    const young = { ...input, useCredit: true, store: 'apple' } as const;
    await expect(service.pay(USER, bookId, young)).rejects.toBeInstanceOf(ForbiddenException);
    // Intet hænger: ingen ordre, og gavekortet er der stadig.
    expect(await db.select().from(orders)).toHaveLength(0);
    expect(await creditBalance(db, USER, 'dkk')).toBe(10000);

    await credit(14900);
    expect(await service.pay(USER, bookId, young)).toEqual({ paid: true, clientSecret: null });
  });

  it('dækker gavekortet det hele, er bogen betalt uden Stripe og uden melding', async () => {
    await credit(24900);
    const payment = await service.pay(USER, bookId, { ...input, useCredit: true, store: null, storeToken: null });
    expect(payment).toEqual({ paid: true, clientSecret: null });
    expect(intents.size).toBe(0);
    expect(await db.select().from(storeReports)).toEqual([]);
  });

  it('et nyt køb annullerer det gamle og giver kreditten fri', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    await service.pay(USER, bookId, { ...input, useCredit: true });
    expect(intents.get('pi_1')!.status).toBe('canceled');
    expect(intents.get('pi_2')!.amount).toBe(14900);
  });

  it('er det gamle køb betalt, kan der ikke købes igen', async () => {
    await service.pay(USER, bookId, input);
    intents.get('pi_1')!.status = 'succeeded';
    await expect(service.pay(USER, bookId, input)).rejects.toThrow(ConflictException);
  });

  it('et køb på web stopper et åbent køb i appen og får kreditten', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    const checkout = await service.checkout(USER, bookId, 'https://app', { pages: 10, embedded: true, useCredit: true });
    expect(checkout.clientSecret).toBe('cs_1_secret');
    expect(intents.get('pi_1')!.status).toBe('canceled');
    expect(await creditBalance(db, USER, 'dkk')).toBe(0);
  });

  it('et opgivet køb holder kun på kreditten en halv time', async () => {
    await credit(10000);
    await service.pay(USER, bookId, { ...input, useCredit: true });
    await releaseStaleIntents(db, stripe, USER);
    expect(await creditBalance(db, USER, 'dkk')).toBe(0);

    await db.update(orders).set({ createdAt: new Date(Date.now() - 32 * 60 * 1000) });
    await releaseStaleIntents(db, stripe, USER);
    expect(await creditBalance(db, USER, 'dkk')).toBe(10000);
    expect(intents.get('pi_1')!.status).toBe('canceled');
  });
});
