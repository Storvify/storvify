import { PGlite } from '@electric-sql/pglite';
import type { Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { SessionsService } from './sessions.service';

// Enheder under Indstillinger mod en rigtig Postgres i processen. auth.sessions
// ejes af Supabase og laves her med de kolonner, vi læser.

const USER = '00000000-0000-4000-8000-000000000001';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const CHROME_NEWER = CHROME.replace('130.0.0.0', '131.0.0.0');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

let client: PGlite;
let service: SessionsService;

async function session(id: number, userAgent: string, minutesAgo: number) {
  const uuid = `00000000-0000-4000-8000-0000000001${String(id).padStart(2, '0')}`;
  await client.query(
    `insert into auth.sessions (id, user_id, created_at, user_agent) values ($1, $2, now() - ($3 || ' minutes')::interval, $4)`,
    [uuid, USER, minutesAgo, userAgent],
  );
  return uuid;
}

async function remaining() {
  return (await client.query<{ id: string }>('select id from auth.sessions order by id')).rows.map((r) => r.id);
}

beforeEach(async () => {
  client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.sessions (
      id uuid primary key, user_id uuid not null, created_at timestamptz, updated_at timestamptz,
      refreshed_at timestamp, not_after timestamptz, user_agent text
    );
  `);
  service = new SessionsService(drizzle(client, { casing: 'snake_case' }) as unknown as Db);
});

describe('enheder i indstillinger', () => {
  it('viser én række pr. enhed, og log ud fjerner alle enhedens logins', async () => {
    const current = await session(1, CHROME, 0);
    const oldChrome = await session(2, CHROME_NEWER, 30);
    await session(3, IPHONE, 10);
    await session(4, IPHONE, 60 * 24);

    const devices = await service.list(USER, current);
    expect(devices.map((d) => [d.browser, d.os, d.current])).toEqual([
      ['Chrome', 'Windows', true],
      ['Safari', 'iOS', false],
    ]);

    await service.signOut(USER, current, devices[1]!.id);
    expect(await remaining()).toEqual([current, oldChrome].sort());
  });
});
