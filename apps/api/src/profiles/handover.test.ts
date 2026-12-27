import { PGlite } from '@electric-sql/pglite';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as schema from '@storvify/db';
import {
  adminActions,
  bookAccess,
  bookChapters,
  bookHandovers,
  bookOutlines,
  books,
  bookWritings,
  closeAccount,
  expiredAccounts,
  HANDOVER_DELETES,
  HANDOVER_KEEPS,
  interviewSessions,
  profiles,
  reopenAccount,
  settleHandovers,
  storyBibles,
  type Db,
} from '@storvify/db';
import { HEIR_CONSENT_VERSION } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { eq, getTableColumns, getTableName, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessService } from '../access/access.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { BooksService } from '../books/books.service';
import type { BrevoService } from '../mail/brevo.service';
import { AccountService } from './account.service';
import { HandoverService } from './handover.service';

vi.mock('./apple-revoke', () => ({ revokeApple: vi.fn() }));
vi.mock('varlock/env', () => ({ ENV: { APP_URL: 'http://app.test' } }));
vi.mock('@storvify/shared', async (original) => ({ ...(await original<object>()), HANDOVER_ENABLED: true }));

// Giv bogen videre, når kontoen slettes (docs/DOMAIN.md), mod en rigtig
// Postgres i processen.
const USER = '00000000-0000-4000-8000-000000000001';
const HEIR = '00000000-0000-4000-8000-000000000002';
const STRANGER = '00000000-0000-4000-8000-000000000003';
const BEFORE = new Date('2026-05-01T10:00:00Z');
const CLOSED = new Date('2026-05-10T10:00:00Z');

let client: PGlite;
let db: Db;
let booksService: BooksService;
let access: AccessService;
let handovers: HandoverService;
let service: AccountService;

let statements: string[];

// Skemaet er ens for alle tests, og det er det langsomme.
beforeAll(async () => {
  statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
});

beforeEach(async () => {
  client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create table auth.sessions (
      id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz,
      updated_at timestamptz, refreshed_at timestamp, not_after timestamptz, user_agent text
    );
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users (id) values ('${USER}'), ('${HEIR}'), ('${STRANGER}');
  `);
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([{ id: USER, name: 'Inger' }, { id: HEIR }, { id: STRANGER }]);
  booksService = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  access = new AccessService(db, booksService, {} as BrevoService);
  handovers = new HandoverService(db, booksService);
  service = new AccountService(db, { add: async () => ({}) } as unknown as Queue, booksService, handovers);
});

const offer = (bookId: string) => ({ bookId, toUserId: HEIR, consentVersion: '1' });

// En færdig, købt bog med et interview, som HEIR kan læse.
async function sharedBook() {
  const { id } = await booksService.create(USER, { templateId: 'one-chapter' });
  await db.update(books).set({ paidAt: BEFORE, readAloud: 'text' }).where(eq(books.id, id));
  await db.insert(bookAccess).values({ bookId: id, userId: HEIR, role: 'recipient' });
  await db.insert(storyBibles).values({ bookId: id, status: 'approved' });
  await db.insert(bookOutlines).values({ bookId: id, status: 'chosen' });
  await db.insert(bookWritings).values({ bookId: id, status: 'written' });
  await db
    .insert(bookChapters)
    .values({ bookId: id, index: 0, title: 'Gården', content: [], wordCount: 0, promptVersion: '1', lockedAt: BEFORE });
  await db.insert(interviewSessions).values({ bookId: id });
  return id;
}

async function handedOverBook() {
  const id = await sharedBook();
  await closeAccount(db, USER, BEFORE, [offer(id)]);
  await db.update(bookHandovers).set({ acceptedAt: BEFORE });
  await settleHandovers(db, CLOSED);
  return id;
}

describe('når fristen er gået', () => {
  it('en bog, modtageren har sagt ja til, skifter ejer uden svarene, når fristen er gået', async () => {
    const id = await sharedBook();
    await closeAccount(db, USER, BEFORE, [offer(id)]);
    await db.update(bookHandovers).set({ acceptedAt: BEFORE });
    await settleHandovers(db, CLOSED);

    const [row] = await db.select().from(books);
    expect(row).toMatchObject({ id, creatorId: HEIR, deletedAt: null });
    expect(row!.handedOverAt).not.toBeNull();
    expect(await db.select().from(bookChapters)).toHaveLength(1);
    expect(await db.select().from(interviewSessions)).toHaveLength(0);
    expect((await db.select().from(bookAccess)).map((a) => a.userId)).toEqual([HEIR]);
    // Nu kan fortællerens konto slettes helt.
    expect(await expiredAccounts(db, CLOSED)).toEqual([USER]);
  });

  it.each(['intet svar', 'nej', 'modtageren har lukket sin konto'])('bogen slettes ved: %s', async (reason) => {
    const id = await sharedBook();
    await closeAccount(db, USER, BEFORE, [offer(id)]);
    if (reason === 'nej') await db.update(bookHandovers).set({ declinedAt: BEFORE });
    if (reason === 'modtageren har lukket sin konto') {
      await db.update(bookHandovers).set({ acceptedAt: BEFORE });
      await closeAccount(db, HEIR, CLOSED);
    }
    await settleHandovers(db, CLOSED);
    expect((await db.select().from(books))[0]).toMatchObject({ id, creatorId: USER, deletedAt: BEFORE });
  });

  it('intet flyttes før fristen, og en genåbning fjerner valget', async () => {
    const id = await sharedBook();
    await closeAccount(db, USER, CLOSED, [offer(id)]);
    await db.update(bookHandovers).set({ acceptedAt: CLOSED });
    await settleHandovers(db, BEFORE);
    expect((await db.select().from(books))[0]).toMatchObject({ creatorId: USER, deletedAt: null });

    await reopenAccount(db, USER, BEFORE);
    expect(await db.select().from(bookHandovers)).toHaveLength(0);
  });

  // En ny tabel med bogens data skal placeres bevidst, ellers følger fortællerens
  // råmateriale med til den nye ejer.
  it('hver tabel med book_id er enten slettet eller beholdt ved en overdragelse', () => {
    const withBook = (Object.values(schema) as unknown[])
      .filter((value): value is PgTable => is(value, PgTable))
      .filter((table) => 'bookId' in getTableColumns(table))
      .map((table) => getTableName(table));
    const placed = [...HANDOVER_DELETES.map((table) => getTableName(table)), ...HANDOVER_KEEPS];
    expect(placed.sort()).toEqual(withBook.sort());
  });
});

describe('valget og svaret', () => {
  it('en delt bog viser ejerens navn for modtageren og ikke for ejeren selv', async () => {
    const id = await handedOverBook();
    await db.update(profiles).set({ name: 'Mads' }).where(eq(profiles.id, HEIR));
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    expect(await booksService.list(STRANGER)).toMatchObject([{ id, sharedBy: 'Mads' }]);
    expect(await booksService.list(HEIR)).toMatchObject([{ id, sharedBy: null }]);
  });

  it('den nye ejer kan læse, dele og slette, men ikke ændre bogen', async () => {
    const id = await handedOverBook(); // sharedBook + closeAccount + ja + settleHandovers
    const book = await booksService.get(HEIR, id);
    expect(book).toMatchObject({ role: 'recipient', keeper: true, sharedBy: null, progress: { stage: 'ready' } });
    await expect(access.createLink(HEIR, id)).resolves.toMatchObject({ people: [] });
    await expect(booksService.rename(HEIR, id, { title: 'Ny' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(booksService.getAsCreator(HEIR, id)).rejects.toBeInstanceOf(ForbiddenException);
    await booksService.delete(HEIR, id);
    await expect(booksService.get(HEIR, id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('en bog kan kun gives til en, der kan læse den', async () => {
    const id = await sharedBook();
    await expect(service.close(USER, undefined, { handovers: [{ bookId: id, toUserId: STRANGER }] }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect((await db.select().from(profiles)).find((p) => p.id === USER)?.closedAt).toBeNull();
  });

  it('kun modtageren kan svare, og kun én gang', async () => {
    const id = await sharedBook();
    await closeAccount(db, USER, new Date(), [offer(id)]);
    await expect(handovers.answer(STRANGER, id, true)).rejects.toBeInstanceOf(NotFoundException);
    await handovers.answer(HEIR, id, true);
    await expect(handovers.answer(HEIR, id, false)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('hvem der skal passe på bogen efter ejeren', () => {
  const choose = (userId: string) => ({ userId, consentVersion: HEIR_CONSENT_VERSION }) as const;
  const heirs = async (bookId: string) =>
    (await access.overview(USER, bookId)).people.filter((person) => person.heir).map((person) => person.userId);

  it('ejeren kan vælge én, skifte og fjerne valget', async () => {
    const id = await sharedBook();
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    await access.setHeir(USER, id, choose(HEIR));
    await access.setHeir(USER, id, choose(STRANGER));
    expect(await heirs(id)).toEqual([STRANGER]);
    await access.setHeir(USER, id, { userId: null });
    expect(await heirs(id)).toEqual([]);
  });

  it('kun ejeren kan vælge, og kun en, der har adgang', async () => {
    const id = await handedOverBook(); // HEIR ejer nu bogen
    await expect(access.setHeir(HEIR, id, choose(STRANGER))).rejects.toBeInstanceOf(BadRequestException);
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    await expect(access.setHeir(STRANGER, id, choose(HEIR))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('valget forsvinder med adgangen og kommer ikke igen med en ny', async () => {
    const id = await sharedBook();
    await access.setHeir(USER, id, choose(HEIR));
    await access.remove(USER, id, HEIR);
    await db.insert(bookAccess).values({ bookId: id, userId: HEIR, role: 'recipient' });
    expect(await heirs(id)).toEqual([]);
  });

  it('den valgte er markeret, når kontoen skal slettes', async () => {
    const id = await handedOverBook(); // HEIR ejer nu bogen
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    await access.setHeir(HEIR, id, choose(STRANGER));
    expect(await handovers.options(HEIR)).toMatchObject([{ bookId: id, people: [{ userId: STRANGER, heir: true }] }]);
  });
});

describe('når fortælleren dør', () => {
  // HEIR ejer den færdige bog, og STRANGER kan læse den.
  async function finishedBook(chosen: boolean) {
    const id = await handedOverBook();
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    if (chosen) await access.setHeir(HEIR, id, { userId: STRANGER, consentVersion: HEIR_CONSENT_VERSION });
    return id;
  }
  const report = (role = 'superadmin') => service.closeAfterDeath(USER, role, HEIR, { note: 'Dødsattest, sag #1042' });
  const closedAt = async () => (await db.select().from(profiles).where(eq(profiles.id, HEIR)))[0]!.closedAt;

  it('den valgte spørges, og loggen siger, hvilken dokumentation vi har set', async () => {
    const id = await finishedBook(true);
    await report();
    expect(await handovers.offers(STRANGER)).toMatchObject([{ bookId: id }]);
    expect(await db.select().from(adminActions)).toMatchObject([
      { staffId: USER, customerId: HEIR, action: 'account_closed_death', note: 'Dødsattest, sag #1042', createdAt: await closedAt() },
    ]);
  });

  it.each(['ingen er valgt', 'den valgte har lukket sin konto'])('kontoen lukkes ikke, når %s', async (reason) => {
    await finishedBook(reason !== 'ingen er valgt');
    if (reason !== 'ingen er valgt') await closeAccount(db, STRANGER, CLOSED);
    await expect(report()).rejects.toBeInstanceOf(ConflictException);
    expect(await closedAt()).toBeNull();
  });

  it('kun en superadmin må', async () => {
    await finishedBook(true);
    await expect(report('admin')).rejects.toBeInstanceOf(ForbiddenException);
    expect(await closedAt()).toBeNull();
  });
});

describe('når fortælleren vil have en overdraget bog slettet', () => {
  // HEIR ejer bogen, og STRANGER kan læse den.
  async function passedOn() {
    const id = await handedOverBook();
    await db.insert(bookAccess).values({ bookId: id, userId: STRANGER, role: 'recipient' });
    return id;
  }
  const remove = (id: string, role = 'superadmin', owner = HEIR) =>
    service.deleteForNarrator(STRANGER, role, owner, id, { note: 'Sag #1042' });

  it('bogen forsvinder for ejeren og familien, og det står i loggen', async () => {
    const id = await passedOn();
    await remove(id);
    await expect(booksService.get(HEIR, id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(booksService.get(STRANGER, id)).rejects.toBeInstanceOf(NotFoundException);
    expect(await db.select().from(adminActions)).toMatchObject([
      { staffId: STRANGER, customerId: HEIR, action: 'handover_deleted', targetId: id, note: 'Sag #1042' },
    ]);
  });

  it('bogen kommer ikke igen, når ejeren åbner sin lukkede konto', async () => {
    const id = await passedOn();
    await closeAccount(db, HEIR, CLOSED);
    await remove(id);
    await reopenAccount(db, HEIR, BEFORE);
    await expect(booksService.get(HEIR, id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('bogen kan ikke overtages af en tredje, når ejeren selv var ved at give den videre', async () => {
    const id = await passedOn();
    await closeAccount(db, HEIR, new Date(), [{ ...offer(id), toUserId: STRANGER }]);
    await remove(id);
    expect(await handovers.offers(STRANGER)).toEqual([]);
  });

  it('en bog, der ikke er givet videre, kan ikke slettes herfra', async () => {
    const id = await sharedBook();
    await expect(remove(id, 'superadmin', USER)).rejects.toBeInstanceOf(ConflictException);
    expect((await db.select().from(books))[0]!.deletedAt).toBeNull();
  });

  it('kun en superadmin må', async () => {
    const id = await passedOn();
    await expect(remove(id, 'admin')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
