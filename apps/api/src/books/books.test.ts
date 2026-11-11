import { NotFoundException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { BooksService } from './books.service';

// Adgang til bøger (#43) mod en rigtig Postgres i processen. auth.users ejes af
// Supabase og laves her i hånden med de kolonner, vi læser.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';

let service: BooksService;
let db: Db;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${OWNER_ID}', 'ejer@example.com'), ('${OTHER_ID}', 'anden@example.com');
  `);
  // Hele skemaet, fordi en bogs fremskridt læses fra flere tabeller.
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  await client.exec(`insert into profiles (id) values ('${OWNER_ID}'), ('${OTHER_ID}')`);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  service = new BooksService(db, {} as Queue);
});

describe('adgang til bøger', () => {
  it('en bruger kan ikke se eller hente en anden brugers bog', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'life-story' });

    expect((await service.list(OWNER_ID)).map((b) => b.id)).toEqual([book.id]);
    expect(await service.list(OTHER_ID)).toEqual([]);
    await expect(service.get(OTHER_ID, book.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ledende spørgsmål efter alder', () => {
  const opener = async (birthDate: string) => {
    await db.update(schema.profiles).set({ birthDate }).where(eq(schema.profiles.id, OWNER_ID));
    const book = await service.create(OWNER_ID, { templateId: 'one-chapter' });
    return (await service.getStory(OWNER_ID, book.id)).topics[0]!.prompts[0]!;
  };

  it('kun de ældste bliver spurgt om deres oldebarn', async () => {
    expect(await opener('1991-01-01')).not.toContain('oldebarn');
    expect(await opener('1950-01-01')).toContain('oldebarn');
  });
});
