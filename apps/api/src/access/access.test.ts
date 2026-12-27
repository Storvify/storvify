import { GoneException, HttpException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookAccess, books as booksTable, profiles, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import type { BrevoService } from '../mail/brevo.service';
import { AccessService, EMAIL_INVITES_PER_DAY } from './access.service';

// Invitationer til en bog (#81) mod en rigtig Postgres i processen.

vi.mock('varlock/env', () => ({ ENV: { APP_URL: 'http://app.test' } }));

const CREATOR = '00000000-0000-4000-8000-000000000001';
const SISTER = '00000000-0000-4000-8000-000000000002';
const COUSIN = '00000000-0000-4000-8000-000000000003';

let db: Db;
let access: AccessService;
let bookId: string;
let sent: { to: string; body: string; html: string }[];

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${CREATOR}', 'mor@example.com'), ('${SISTER}', 'soster@example.com'), ('${COUSIN}', 'fætter@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  await client.exec(`insert into profiles (id, name) values ('${CREATOR}', 'Inger'), ('${SISTER}', 'Sofie'), ('${COUSIN}', 'Jens')`);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;

  sent = [];
  const brevo = {
    send: async (mail: { to: string; body: string; html: string }) => {
      sent.push(mail);
      return 'brevo-1@smtp-relay.mailin.fr';
    },
  } as unknown as BrevoService;
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  access = new AccessService(db, books, brevo);
  bookId = (await books.create(CREATOR, { templateId: 'life-story' })).id;
});

const token = (body: string) => /\/invite\/([a-z0-9]{24})/.exec(body)![1]!;
const role = async (userId: string) =>
  (await db.select().from(bookAccess).where(eq(bookAccess.userId, userId))).find((a) => a.bookId === bookId)?.role;

describe('invitationer', () => {
  it('en bruger kan højst sende EMAIL_INVITES_PER_DAY invitationsmails i døgnet', async () => {
    for (let i = 0; i < EMAIL_INVITES_PER_DAY; i++) {
      await access.inviteByEmail(CREATOR, bookId, { email: `gaest${i}@example.com` });
    }
    await expect(
      access.inviteByEmail(CREATOR, bookId, { email: 'en-for-meget@example.com' }),
    ).rejects.toBeInstanceOf(HttpException);
    expect(sent).toHaveLength(EMAIL_INVITES_PER_DAY);
  });

  it('en mail giver adgang til den første, der siger ja, og kun til den ene', async () => {
    await access.inviteByEmail(CREATOR, bookId, { email: 'soster@example.com' });
    const mailToken = token(sent[0]!.body);

    expect(await access.accept(SISTER, mailToken)).toEqual({ bookId });
    expect(await role(SISTER)).toBe('recipient');
    await expect(access.accept(COUSIN, mailToken)).rejects.toBeInstanceOf(GoneException);
    expect((await access.overview(CREATOR, bookId)).invites).toEqual([]);
  });

  it('en mail til en, der har en konto, beder dem logge ind; ellers beder den dem oprette en', async () => {
    await access.inviteByEmail(CREATOR, bookId, { email: 'soster@example.com' });
    await access.inviteByEmail(CREATOR, bookId, { email: 'ny@example.com' });

    expect(sent[0]!.body).toContain('Log ind');
    expect(sent[0]!.body).not.toContain('Opret');
    expect(sent[1]!.body).toContain('Opret en gratis konto');
  });

  // Afsenderen bestemmer selv navn og titel, og mailen går til fremmede.
  it('navn og titel kan ikke lægge HTML ind i mailen', async () => {
    await db.update(profiles).set({ name: '<a href="https://ond.test">Klik</a>' }).where(eq(profiles.id, CREATOR));
    await db.update(booksTable).set({ title: '<img src=x>' }).where(eq(booksTable.id, bookId));
    await access.inviteByEmail(CREATOR, bookId, { email: 'ny@example.com' });

    expect(sent[0]!.html).toContain(`/invite/${token(sent[0]!.body)}"`);
    expect(sent[0]!.html).not.toContain('<a href="https://ond.test">');
    expect(sent[0]!.html).not.toContain('<img src=x>');
  });

  it('et delelink virker for flere, til skaberen lukker det, og givet adgang bliver', async () => {
    const { link } = await access.createLink(CREATOR, bookId);
    await access.accept(SISTER, link!.token);
    await access.revoke(CREATOR, bookId, link!.id);

    await expect(access.accept(COUSIN, link!.token)).rejects.toBeInstanceOf(GoneException);
    expect(await role(SISTER)).toBe('recipient');
  });

  it('kun skaberen kan se og ændre, hvem der har adgang, og kan fjerne en modtager', async () => {
    const { link } = await access.createLink(CREATOR, bookId);
    await access.accept(SISTER, link!.token);

    // 403 på en færdig bog, 404 før den er færdig: modtageren kan ikke se den endnu.
    await expect(access.overview(SISTER, bookId)).rejects.toBeInstanceOf(HttpException);
    await expect(access.remove(SISTER, bookId, CREATOR)).rejects.toBeInstanceOf(HttpException);

    const after = await access.remove(CREATOR, bookId, SISTER);
    expect(after.people).toEqual([]);
    expect(await role(SISTER)).toBeUndefined();
  });
});
