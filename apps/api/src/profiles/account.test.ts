import { PGlite } from '@electric-sql/pglite';
import { ForbiddenException, GoneException } from '@nestjs/common';
import * as schema from '@storvify/db';
import {
  accountsToRemind,
  books,
  closeAccount,
  deleteExpiredBooks,
  expiredAccounts,
  profiles,
  reopenAccount,
  type Db,
} from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BooksService } from '../books/books.service';
import { AccountService } from './account.service';
import { revokeApple } from './apple-revoke';
import type { HandoverService } from './handover.service';

vi.mock('./apple-revoke', () => ({ revokeApple: vi.fn() }));

// Luk og genåbn en konto (docs/DOMAIN.md, "Sletning af konto") mod en rigtig
// Postgres i processen.
const USER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const BEFORE = new Date('2026-05-01T10:00:00Z');
const CLOSED = new Date('2026-05-10T10:00:00Z');

let client: PGlite;
let db: Db;
let add: ReturnType<typeof vi.fn>;
let service: AccountService;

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
    insert into auth.users (id) values ('${USER}'), ('${OTHER}');
    insert into auth.sessions (user_id) values ('${USER}'), ('${USER}'), ('${OTHER}');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([{ id: USER }, { id: OTHER }]);
  add = vi.fn(async () => ({}));
  const ready = { readyBookIds: async () => ['00000000-0000-4000-8000-0000000000aa'] };
  service = new AccountService(db, { add } as unknown as Queue, ready as unknown as BooksService, {
    check: async () => [],
  } as unknown as HandoverService);
});

const book = async (creatorId: string, title: string, deletedAt: Date | null = null) => {
  const [row] = await db
    .insert(books)
    .values({ creatorId, title, template: 'one-chapter', language: 'da', deletedAt })
    .returning();
  return row!.id;
};

const deletedAt = async () => new Map((await db.select().from(books)).map((row) => [row.id, row.deletedAt]));

describe('luk og genåbn konto', () => {
  it('genåbning giver bøgerne tilbage, men ikke en bog, brugeren selv havde slettet før', async () => {
    const mine = await book(USER, 'Min bog');
    const gone = await book(USER, 'Slettet før', BEFORE);
    const others = await book(OTHER, 'En andens bog');

    await closeAccount(db, USER, CLOSED);
    expect(await deletedAt()).toEqual(new Map([[mine, CLOSED], [gone, BEFORE], [others, null]]));

    expect(await reopenAccount(db, USER, BEFORE)).toBe(true);
    expect(await deletedAt()).toEqual(new Map([[mine, null], [gone, BEFORE], [others, null]]));
  });

  it('en konto kan ikke genåbnes, når fristen er gået', async () => {
    const mine = await book(USER, 'Min bog');
    await closeAccount(db, USER, BEFORE);
    await expect(service.reopen(USER)).rejects.toBeInstanceOf(GoneException);
    expect((await deletedAt()).get(mine)).toEqual(BEFORE);
  });

  it('lukning logger alle brugerens enheder ud og bestiller mails én gang', async () => {
    await service.close(USER, undefined);
    await service.close(USER, undefined);
    const left = await client.query<{ user_id: string }>('select user_id from auth.sessions');
    expect(left.rows).toEqual([{ user_id: OTHER }]);
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('kontoen lukkes, også når Apple ikke vil trække login tilbage', async () => {
    vi.mocked(revokeApple).mockRejectedValueOnce(new Error('Apple token 400'));
    await service.close(USER, undefined, { appleCode: 'kode' });
    expect(revokeApple).toHaveBeenCalledWith('kode');
    expect((await db.select().from(profiles)).find(({ id }) => id === USER)?.closedAt).not.toBeNull();
  });

  it('vores egne konti kan ikke lukkes', async () => {
    await expect(service.close(USER, 'admin')).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('oprydning efter lukkede konti', () => {
  it('kun en konto, hvis frist er gået, og hvis bøger er væk, kan slettes', async () => {
    await book(USER, 'Min bog');
    await closeAccount(db, USER, BEFORE);
    await closeAccount(db, OTHER, CLOSED);
    const cutoff = new Date('2026-05-05T00:00:00Z');

    expect(await expiredAccounts(db, cutoff)).toEqual([]);
    await deleteExpiredBooks(db, cutoff);
    expect(await expiredAccounts(db, cutoff)).toEqual([USER]);
  });

  it('påmindelsen sendes kun én gang, og ikke når fristen allerede er gået', async () => {
    await closeAccount(db, USER, BEFORE);
    await closeAccount(db, OTHER, CLOSED);
    const ids = async (cutoff: Date, before: Date) => (await accountsToRemind(db, cutoff, before)).map((row) => row.id);
    const later = new Date('2026-05-12T00:00:00Z');

    expect(await ids(BEFORE, CLOSED)).toEqual([USER]);
    expect(await ids(CLOSED, later)).toEqual([OTHER]);
    await db.update(profiles).set({ closeReminderAt: later });
    expect(await ids(BEFORE, later)).toEqual([]);
  });
});
