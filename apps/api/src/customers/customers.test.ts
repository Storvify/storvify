import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import {
  adminActions,
  aiUsage,
  giftCards,
  orders,
  profiles,
  books,
  supportThreads,
  type Db,
} from '@storvify/db';
import { giftToday, SEND_DUE_GIFTS, type AdminActionFilter, type IssueGift } from '@storvify/shared';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { ConflictException, ForbiddenException, GoneException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GiftsService } from '../gifts/gifts.service';
import { MetricsService } from '../metrics/metrics.service';
import { OrdersService } from '../orders/orders.service';
import type { SampleService } from '../sample/sample.service';
import { SupportThreadsService } from '../support/support-threads.service';
import { CustomersService } from './customers.service';

// Kunder og gavekort i admin (#86) mod en rigtig Postgres i processen.
vi.mock('varlock/env', () => ({ ENV: { STRIPE_SECRET_KEY: 'rk_test' } }));

const STAFF = '00000000-0000-4000-8000-000000000001';
const BUYER = '00000000-0000-4000-8000-000000000002';
const RECIPIENT = '00000000-0000-4000-8000-000000000003';

let db: Db;
let customers: CustomersService;
let gifts: GiftsService;
let giftsQueue: { add: ReturnType<typeof vi.fn> };
let testerAccess: { allow: ReturnType<typeof vi.fn>; revoke: ReturnType<typeof vi.fn> };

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
    insert into auth.users (id, email) values
      ('${STAFF}', 'staff@storvify.com'), ('${BUYER}', 'sofie@example.com'), ('${RECIPIENT}', 'mor@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([
    { id: STAFF, name: 'Tobias' },
    { id: BUYER, name: 'Sofie Hansen' },
    { id: RECIPIENT, name: 'Mor' },
  ]);
  giftsQueue = { add: vi.fn().mockResolvedValue(undefined) };
  testerAccess = { allow: vi.fn().mockResolvedValue(undefined), revoke: vi.fn().mockResolvedValue(undefined) };
  customers = new CustomersService(
    db,
    new SupportThreadsService(db, {} as never, {} as never),
    giftsQueue as never,
    testerAccess as never,
  );
  gifts = new GiftsService(
    db,
    { basePrice: async () => ({ amount: 49900, currency: 'dkk' }) } as unknown as SampleService,
    { add: vi.fn().mockResolvedValue(undefined) } as never,
    {} as never,
  );
});

const issue = (input: Partial<IssueGift> = {}) =>
  customers.issue(STAFF, {
    customerId: RECIPIENT,
    recipientName: 'Mor',
    recipientEmail: 'mor@example.com',
    fromName: 'Storvify',
    message: null,
    delivery: 'email',
    locale: 'da',
    extraPages: 0,
    reason: 'compensation',
    note: 'Bogen sad fast i to dage',
    schedule: null,
    ...input,
  });

describe('gavekort fra admin', () => {
  it('et udstedt gavekort kan indløses som et købt, og udstedelsen står i loggen', async () => {
    const gift = await issue();
    expect(gift).toMatchObject({ source: 'issued', status: 'scheduled', amount: null });

    expect((await gifts.redeem(RECIPIENT, gift.code)).redeemed).toBe('byYou');

    const [action] = await db.select().from(adminActions);
    expect(action).toMatchObject({
      staffId: STAFF,
      customerId: RECIPIENT,
      action: 'gift_issued',
      targetId: gift.id,
      reason: 'compensation',
    });
  });

  it('et udstedt gavekort tæller ikke som et køb eller en betalende kunde', async () => {
    await issue({ customerId: null });
    // Ugegrafen bruger db.execute, som PGlite svarer anderledes på; den er ikke det, der testes.
    vi.spyOn(MetricsService.prototype as never, 'weekly').mockResolvedValue([] as never);
    const visitors = { count: async () => null };
    const metrics = await new MetricsService(db, {} as never, visitors as never).overview();
    expect(metrics.paying.total).toBe(0);
    expect((await new OrdersService(db).list(STAFF)).orders).toEqual([]);
  });

  it('en testbruger står som test i Brugere, men tæller ikke som signup', async () => {
    const gift = await issue({ customerId: null, reason: 'test' });
    await gifts.redeem(RECIPIENT, gift.code);

    const testers = (await customers.list({ kind: 'tester', offset: 0 })).items;
    expect(testers.map((c) => [c.id, c.tester])).toEqual([[RECIPIENT, true]]);

    vi.spyOn(MetricsService.prototype as never, 'weekly').mockResolvedValue([] as never);
    const visitors = { count: async () => null };
    const metrics = await new MetricsService(db, {} as never, visitors as never).overview();
    // Staff og køberen er signups; testbrugeren er ikke.
    expect(metrics.signups.total).toBe(2);
  });

  it('et gavekort til nu sendes med det samme, ikke ved workerens næste runde', async () => {
    await issue();
    expect(giftsQueue.add).toHaveBeenCalledWith(SEND_DUE_GIFTS, {});
  });

  it('et planlagt gavekort sendes på det valgte tidspunkt', async () => {
    const tomorrow = new Date(`${giftToday()}T12:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const deliverOn = tomorrow.toISOString().slice(0, 10);
    const gift = await issue({ schedule: { deliverOn, deliverTime: '09:30' } });
    expect(gift).toMatchObject({ status: 'scheduled', deliverOn, deliverTime: '09:30' });
  });

  it('et annulleret gavekort kan ikke indløses', async () => {
    const gift = await issue();
    await customers.cancel(STAFF, gift.id, { note: 'Fejl i modtagerens navn' });

    await expect(gifts.redeem(RECIPIENT, gift.code)).rejects.toThrow(GoneException);
    expect((await gifts.publicPreview('127.0.0.1', gift.code)).state).toBe('cancelled');
    expect((await customers.giftCard(gift.id)).actions.map((a) => a.action)).toEqual([
      'gift_cancelled',
      'gift_issued',
    ]);
  });

  it('et indløst gavekort kan hverken gensendes eller annulleres', async () => {
    const gift = await issue();
    await gifts.redeem(RECIPIENT, gift.code);
    await expect(customers.cancel(STAFF, gift.id, { note: 'x' })).rejects.toThrow(
      ConflictException,
    );
    await expect(
      customers.resend(STAFF, gift.id, { recipientEmail: 'ny@example.com', note: 'x' }),
    ).rejects.toThrow(ConflictException);
  });

  // Appen er låst bag Cloudflare Access før lanceringen. En testperson kommer
  // ind via listen "Testpersoner", så længe testgavekortet gælder.
  it('kun et testgavekort giver modtageren adgang gennem Access, og annulleres det, fjernes den', async () => {
    await issue();
    expect(testerAccess.allow).not.toHaveBeenCalled();

    const gift = await issue({ reason: 'test' });
    expect(testerAccess.allow).toHaveBeenCalledWith('mor@example.com');

    await customers.resend(STAFF, gift.id, { recipientEmail: 'mor2@example.com', note: 'Ny mail' });
    expect(testerAccess.allow).toHaveBeenLastCalledWith('mor2@example.com');

    await customers.cancel(STAFF, gift.id, { note: 'Testen er slut' });
    expect(testerAccess.revoke).toHaveBeenCalledWith('mor2@example.com');
  });
});

describe('loggen i admin', () => {
  it('søgning og filtre kombineret giver kun de rækker, der passer på dem alle', async () => {
    const [thread] = await db
      .insert(supportThreads)
      .values({
        origin: 'mail',
        customerEmail: 'sofie@example.com',
        userId: BUYER,
        subject: 'Hjælp',
        replyToken: 'aaaaaaaaaaa1',
      })
      .returning();
    const gift = await issue({ customerId: BUYER });
    const old = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await db.insert(adminActions).values([
      // Passer: sag, staff, i dag.
      { staffId: STAFF, customerId: BUYER, action: 'thread_closed', targetType: 'support_thread', targetId: thread!.id },
      // Forkert medarbejder.
      { staffId: RECIPIENT, customerId: BUYER, action: 'thread_closed', targetType: 'support_thread', targetId: thread!.id },
      // For gammel til 7 dage.
      { staffId: STAFF, customerId: BUYER, action: 'thread_replied', targetType: 'support_thread', targetId: thread!.id, createdAt: old },
      // Forkert kunde.
      { staffId: STAFF, customerId: RECIPIENT, action: 'thread_reopened', targetType: 'support_thread', targetId: thread!.id },
    ]);

    const log = (filter: Partial<AdminActionFilter>) => customers.actions({ offset: 0, ...filter });
    const actions = async (filter: Partial<AdminActionFilter>) =>
      (await log(filter)).items.map((a) => `${a.action}:${a.staff}`);

    const filtered = await log({ q: 'sofie', area: 'support_thread', staff: STAFF, period: 'week' });
    expect(filtered.items.map((a) => a.action)).toEqual(['thread_closed']);
    expect(filtered.total).toBe(1);
    expect(filtered.staff.map((s) => s.name)).toEqual(['Mor', 'Tobias']);

    // Samme tidspunkt, så rækkefølgen er ikke givet.
    expect((await actions({ q: `#${thread!.number}`, action: 'thread_closed' })).sort()).toEqual([
      'thread_closed:Mor',
      'thread_closed:Tobias',
    ]);
    expect(await actions({ q: gift.code.toLowerCase(), area: 'gift_card' })).toEqual(['gift_issued:Tobias']);
    expect(await actions({ q: 'to dage' })).toEqual(['gift_issued:Tobias']);
    expect(await actions({ area: 'question' })).toEqual([]);
  });
});

describe('kunder i admin', () => {
  it('en kunde findes på navn, mail, ordrenummer og gavekode', async () => {
    const [book] = await db
      .insert(books)
      .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
      .returning();
    const [order] = await db
      .insert(orders)
      .values({
        bookId: book!.id,
        userId: BUYER,
        stripeSessionId: 'cs_1',
        paidAt: new Date(),
        amount: 49900,
        currency: 'dkk',
      })
      .returning();
    await db.insert(giftCards).values({
      code: 'ABCDEFGH2345',
      purchaserId: BUYER,
      stripeSessionId: 'cs_2',
      paidAt: new Date(),
      recipientName: 'Far',
      fromName: 'Sofie',
      locale: 'da',
      deliverOn: '2026-12-24',
      delivery: 'print',
    });

    const found = async (q: string) =>
      (await customers.list({ q, offset: 0 })).items.map((c) => c.id);
    expect(await found('sofie han')).toEqual([BUYER]);
    expect(await found('SOFIE@example')).toEqual([BUYER]);
    expect(await found(`SV-${order!.number}`)).toEqual([BUYER]);
    expect(await found('abcd-efgh-2345')).toEqual([BUYER]);

    const [buyer] = (await customers.list({ kind: 'paid', offset: 0 })).items;
    expect(buyer).toMatchObject({
      id: BUYER,
      books: 1,
      purchases: 2,
      spent: [{ amount: 49900, currency: 'dkk' }],
    });
  });

  it('et køb i mobilappen kan refunderes fra kundens side og linker til Stripe', async () => {
    const [book] = await db
      .insert(books)
      .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
      .returning();
    await db.insert(orders).values({
      bookId: book!.id,
      userId: BUYER,
      stripePaymentIntentId: 'pi_app',
      paidAt: new Date(),
      amount: 24900,
      currency: 'dkk',
    });

    const { purchases } = await customers.detail(BUYER);
    expect(purchases).toMatchObject([{ refunds: { refundable: 24900, blocked: null } }]);
    expect(purchases[0]!.stripeUrl).toContain('pi_app');
  });

  it('en bruger med en henvendelse står under Har skrevet til os', async () => {
    await db.insert(supportThreads).values([
      {
        origin: 'mail',
        customerEmail: 'sofie@example.com',
        userId: BUYER,
        subject: 'Hjælp',
        replyToken: 'aaaaaaaaaaa1',
      },
      {
        origin: 'mail',
        customerEmail: 'sofie@example.com',
        userId: BUYER,
        subject: 'Tak',
        replyToken: 'aaaaaaaaaaa2',
        readAt: new Date(),
      },
    ]);

    const contacted = (await customers.list({ kind: 'contacted', offset: 0 })).items;
    expect(contacted.map((c) => c.id)).toEqual([BUYER]);
  });

  it('en bog på kundens side viser sit AI-forbrug', async () => {
    const [book] = await db
      .insert(books)
      .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
      .returning();
    await db.insert(aiUsage).values([
      { bookId: book!.id, step: 'chapter', model: 'm', inputTokens: 1, outputTokens: 1, cost: '1.25' },
      { bookId: book!.id, step: 'outline', model: 'm', inputTokens: 1, outputTokens: 1, cost: '0.5' },
    ]);

    const { books: bookRows } = await customers.detail(BUYER);
    expect(bookRows.map((b) => b.aiCost)).toEqual([1.75]);
  });

  it('en bog på kundens side viser sit AI-forbrug', async () => {
    const [book] = await db
      .insert(books)
      .values({ creatorId: BUYER, title: 'Mors bog', template: 'one-chapter', language: 'da' })
      .returning();
    await db.insert(aiUsage).values([
      { bookId: book!.id, step: 'chapter', model: 'm', inputTokens: 1, outputTokens: 1, cost: '1.25' },
      { bookId: book!.id, step: 'outline', model: 'm', inputTokens: 1, outputTokens: 1, cost: '0.5' },
    ]);

    const { books: bookRows } = await customers.detail(BUYER);
    expect(bookRows.map((b) => b.aiCost)).toEqual([1.75]);
  });

  it('kun en superadmin kan tildele kredit, og den står straks på kontoen', async () => {
    const grant = { amount: 500, reason: 'test' as const, note: null };
    await expect(customers.grantCredit(STAFF, 'admin', BUYER, grant)).rejects.toBeInstanceOf(ForbiddenException);

    const detail = await customers.grantCredit(STAFF, 'superadmin', BUYER, grant);
    expect(detail.customer.credit).toEqual([{ amount: 50000, currency: 'dkk' }]);
    expect(detail.actions.map((a) => [a.action, a.note])).toEqual([['credit_granted', '500 kr.']]);
  });
});
