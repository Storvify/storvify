import { ConflictException, NotFoundException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import { DESCRIBE_PHOTO } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PhotosService } from './photos.service';
import type { SocialStorage } from './social-storage';

vi.mock('varlock/env', () => ({ ENV: {} }));

const STAFF = '00000000-0000-4000-8000-000000000001';

let photos: PhotosService;
let db: Db;
let queue: { add: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${STAFF}', 'os@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  queue = { add: vi.fn() };
  const storage = {
    publicUrl: (path: string) => `https://cdn/${path}`,
    remove: vi.fn(),
  } as unknown as SocialStorage;
  photos = new PhotosService(db, storage, queue as unknown as Queue);
});

async function addPost(values: Partial<typeof schema.posts.$inferInsert>) {
  const [row] = await db
    .insert(schema.posts)
    .values({
      status: 'draft',
      scheduledAt: new Date(),
      platforms: ['instagram'],
      caption: 'Hej',
      mediaUrl: 'https://cdn/edited.jpg',
      mediaType: 'image',
      ...values,
    })
    .returning();
  return row!;
}

describe('fotobiblioteket', () => {
  it('et nyt foto venter på Claudes beskrivelse og lægges i køen', async () => {
    const photo = await photos.create(STAFF, {
      path: 'library/a.jpg',
      source: 'pexels',
      sourceUrl: null,
    });
    expect(photo.status).toBe('describing');
    expect(queue.add).toHaveBeenCalledWith(
      DESCRIBE_PHOTO,
      { photoId: photo.id },
      expect.anything(),
    );
  });

  it('premium følger valget ved upload; uden valg er kun iStock premium', async () => {
    expect(
      (
        await photos.create(STAFF, {
          path: 'library/c.jpg',
          source: 'own',
          sourceUrl: null,
          isPremium: true,
        })
      ).isPremium,
    ).toBe(true);
    expect(
      (await photos.create(STAFF, { path: 'library/a.jpg', source: 'istock', sourceUrl: null }))
        .isPremium,
    ).toBe(true);
    expect(
      (await photos.create(STAFF, { path: 'library/b.jpg', source: 'pexels', sourceUrl: null }))
        .isPremium,
    ).toBe(false);
  });

  it('et foto, et opslag bruger, kan kun arkiveres, ikke slettes', async () => {
    const photo = await photos.create(STAFF, {
      path: 'library/a.jpg',
      source: 'own',
      sourceUrl: null,
    });
    await addPost({ photoId: photo.id });
    await expect(photos.remove(photo.id)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rækkefølgen fra træk og slip bestemmer listen, og et nyt foto står forrest', async () => {
    const add = (path: string) => photos.create(STAFF, { path, source: 'own', sourceUrl: null });
    const a = await add('library/a.jpg');
    const b = await add('library/b.jpg');
    const c = await add('library/c.jpg');
    await photos.reorder({ ids: [b.id, c.id, a.id] });
    const d = await add('library/d.jpg');
    expect((await photos.list()).items.map((p) => p.id)).toEqual([d.id, b.id, c.id, a.id]);
  });
});

describe('brug originalfoto', () => {
  it('bytter grafikken i begge sprogudgaver, og afvises for et udgivet opslag', async () => {
    const groupId = '00000000-0000-4000-8000-0000000000aa';
    const draft = await addPost({ groupId, uneditedMediaUrl: 'https://cdn/original.jpg' });
    const sister = await addPost({
      groupId,
      profile: 'en',
      mediaUrl: 'https://cdn/edited-en.jpg',
      uneditedMediaUrl: 'https://cdn/original-en.jpg',
    });
    const swapped = await photos.swap(draft.id);
    expect(swapped.mediaUrl).toBe('https://cdn/original.jpg');
    expect(swapped.uneditedMediaUrl).toBe('https://cdn/edited.jpg');
    const [other] = await db.select().from(schema.posts).where(eq(schema.posts.id, sister.id));
    expect(other!.mediaUrl).toBe('https://cdn/original-en.jpg');
    expect(other!.uneditedMediaUrl).toBe('https://cdn/edited-en.jpg');

    await db.update(schema.posts).set({ status: 'published' }).where(eq(schema.posts.id, draft.id));
    await expect(photos.swap(draft.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
