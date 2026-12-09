import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PostVisitsService } from './post-visits.service';
import type { TranslationService } from '../translation/translation.service';
import { SocialService } from './social.service';
import type { SocialStorage } from './social-storage';

vi.mock('varlock/env', () => ({ ENV: {} }));

let db: Db;
let social: SocialService;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  const queue = { add: vi.fn() } as unknown as Queue;
  social = new SocialService(
    db,
    {} as SocialStorage,
    queue,
    {} as TranslationService,
    queue,
    {} as PostVisitsService,
  );
});

describe('gem et opslag fra en idé', () => {
  it('det nye opslag får idéen og fotoet, og idéen markeres brugt', async () => {
    const [idea] = await db.insert(schema.contentIdeas).values({ kind: 'idea', body: 'Julegaven' }).returning();
    const [photo] = await db
      .insert(schema.stockPhotos)
      .values({ path: 'library/a.jpg', description: 'Et køkken', hasPeople: false, source: 'own', status: 'ready' })
      .returning();
    const { items } = await social.saveGroup({
      scheduledAt: new Date().toISOString(),
      platforms: ['instagram'],
      bookId: null,
      campaignId: null,
      ideaId: idea!.id,
      status: 'draft',
      removeIds: [],
      variants: [
        {
          id: null,
          profile: 'da',
          caption: 'Hej',
          mediaUrl: 'https://cdn/edited.jpg',
          mediaType: 'image',
          carouselUrls: null,
          photoId: photo!.id,
          uneditedMediaUrl: 'https://cdn/original.jpg',
        },
      ],
    });
    const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, items[0]!.id));
    expect(post).toMatchObject({ ideaId: idea!.id, photoId: photo!.id, uneditedMediaUrl: 'https://cdn/original.jpg' });
    const [after] = await db.select().from(schema.contentIdeas).where(eq(schema.contentIdeas.id, idea!.id));
    expect(after!.status).toBe('used');
  });
});
