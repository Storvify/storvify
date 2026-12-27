import { PGlite } from '@electric-sql/pglite';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Db } from '@storvify/db';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, expect, it, vi } from 'vitest';
import { AllowClosedAccount, AuthGuard } from './auth.guard';

const USER = '00000000-0000-4000-8000-000000000001';
const SESSION = '00000000-0000-4000-8000-000000000002';

vi.mock('varlock/env', () => ({ ENV: { SUPABASE_URL: 'http://localhost', SUPABASE_PUBLISHABLE_KEY: 'test' } }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: USER, session_id: SESSION } }, error: null }) },
  }),
}));

let client: PGlite;
let guard: AuthGuard;

beforeEach(async () => {
  client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.sessions (id uuid primary key, user_id uuid not null, not_after timestamptz);
    create table profiles (id uuid primary key, closed_at timestamptz);
    insert into auth.sessions values ('${SESSION}', '${USER}');
    insert into profiles values ('${USER}');
  `);
  guard = new AuthGuard(drizzle(client, { casing: 'snake_case' }) as unknown as Db, new Reflector());
});

class Routes {
  @AllowClosedAccount()
  open() {}
  other() {}
}

const context = (handler: () => void) =>
  ({
    getHandler: () => handler,
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer x' } }) }),
  }) as unknown as ExecutionContext;

it('en lukket konto kan kun bruge de ruter, der er åbne for den', async () => {
  const { open, other } = Routes.prototype;
  expect(await guard.canActivate(context(other))).toBe(true);

  await client.exec('update profiles set closed_at = now()');
  await expect(guard.canActivate(context(other))).rejects.toBeInstanceOf(ForbiddenException);
  expect(await guard.canActivate(context(open))).toBe(true);
});
