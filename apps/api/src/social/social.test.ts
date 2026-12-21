import { ConflictException, NotFoundException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import { TAKE_DOWN_POSTS, type SavePost } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommentsService } from './comments.service';
import { SocialService } from './social.service';
import type { SocialStorage } from './social-storage';
import type { TranslationService } from '../translation/translation.service';
import type { PostVisitsService } from './post-visits.service';

// Forældresamtykke: en bog må ikke bruges i et opslag uden et aktivt samtykke.

vi.mock('varlock/env', () => ({ ENV: {} }));

const STAFF = '00000000-0000-4000-8000-000000000001';
const BOOK = '00000000-0000-4000-8000-0000000000b1';

let social: SocialService;
let db: Db;
let socialQueue: { add: ReturnType<typeof vi.fn> };
let storage: { pathOf: (url: string) => string; removeMany: ReturnType<typeof vi.fn> };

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
  await client.exec(`
    insert into profiles (id, name) values ('${STAFF}', 'Os');
    insert into books (id, creator_id, title, template, language) values ('${BOOK}', '${STAFF}', 'Mormors liv', 'life-story', 'da');
  `);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  socialQueue = { add: vi.fn() };
  // PostHog er ikke med i testen: ingen besøg.
  const visits = { byPost: async () => null } as unknown as PostVisitsService;
  // Filerne ligger på https://example.com/<sti>.
  storage = { pathOf: (url) => url.replace('https://example.com/', ''), removeMany: vi.fn() };
  social = new SocialService(db, storage as unknown as SocialStorage, {} as Queue, {} as TranslationService, socialQueue as unknown as Queue, visits);
});

const post: SavePost = {
  status: 'approved',
  scheduledAt: '2026-12-07T06:30:00.000Z',
  platforms: ['instagram'],
  caption: 'Hej',
  mediaUrl: 'https://example.com/a.jpg',
  mediaType: 'image',
  carouselUrls: null,
  bookId: BOOK,
  linkUrl: null,
};

describe('opslag med en bog', () => {
  it('afvises uden samtykke, og et tilbagetrukket samtykke tæller ikke', async () => {
    await expect(social.create(post)).rejects.toBeInstanceOf(ConflictException);

    const consent = await social.createConsent(STAFF, { bookId: BOOK, givenBy: 'Forælder', givenOn: '2026-12-01', scopes: ['book'] });
    const created = await social.create(post);
    expect(created.bookTitle).toBe('Mormors liv');

    await social.revokeConsent(consent.id);
    await expect(social.update(created.id, post)).rejects.toBeInstanceOf(ConflictException);
  });

  it('sendes til sletning hos Meta, så snart samtykket trækkes tilbage', async () => {
    const consent = await social.createConsent(STAFF, { bookId: BOOK, givenBy: 'Forælder', givenOn: '2026-12-01', scopes: ['book'] });
    expect(socialQueue.add).not.toHaveBeenCalled();

    await social.revokeConsent(consent.id);

    expect(socialQueue.add).toHaveBeenCalledWith(TAKE_DOWN_POSTS, {}, expect.anything());
  });

  it('afvises, når samtykket ikke dækker bogens tekst', async () => {
    await social.createConsent(STAFF, { bookId: BOOK, givenBy: 'Forælder', givenOn: '2026-12-01', scopes: ['name', 'photo'] });
    await expect(social.create(post)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('afvis et opslag', () => {
  it('kan kun ske for et udkast', async () => {
    const draft = await social.create({ ...post, status: 'draft', bookId: null });
    expect((await social.reject(draft.id)).status).toBe('rejected');

    const approved = await social.create({ ...post, bookId: null });
    await expect(social.reject(approved.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('vores smag', () => {
  it('gælder begge udgaver, vises én gang i listen og forsvinder, når den tømmes', async () => {
    const da = await social.create({ ...post, status: 'draft', bookId: null });
    const en = await social.create({ ...post, status: 'draft', bookId: null });
    const groupId = '00000000-0000-4000-8000-0000000000a1';
    await db.update(schema.posts).set({ groupId }).where(eq(schema.posts.id, da.id));
    await db.update(schema.posts).set({ groupId, profile: 'en' }).where(eq(schema.posts.id, en.id));

    await social.setFeedback(en.id, { liked: false, reasons: ['unclear'], note: 'Hvem er hun?' });
    const listed = (await social.feedback()).items;
    expect(listed.map((p) => [p.id, p.feedbackReasons, p.feedbackNote])).toEqual([[da.id, ['unclear'], 'Hvem er hun?']]);

    await social.setFeedback(da.id, { liked: false, reasons: [], note: '' });
    expect((await social.feedback()).items).toEqual([]);
  });
});

describe('resultater', () => {
  it('sorterer efter interaktioner med delinger dobbelt, deler op i tidsrum og holder sig til perioden', async () => {
    const daysAgo = (days: number, utcHour: number) => {
      const date = new Date(Date.now() - days * 86_400_000);
      date.setUTCHours(utcHour, 30, 0, 0);
      return date;
    };
    // Morgen (07:30 dansk vintertid): 10 likes. Aften (20:30): 5 likes og 4 delinger = 13.
    const morning = await social.create({ ...post, bookId: null });
    const evening = await social.create({ ...post, bookId: null });
    const old = await social.create({ ...post, bookId: null });
    for (const [id, publishedAt] of [
      [morning.id, daysAgo(2, 6)],
      [evening.id, daysAgo(2, 19)],
      [old.id, daysAgo(60, 6)],
    ] as const) {
      await db.update(schema.posts).set({ status: 'published', publishedAt }).where(eq(schema.posts.id, id));
    }
    const fetchedAt = new Date();
    await db.insert(schema.postMetrics).values([
      { postId: morning.id, platform: 'instagram', likes: 10, reach: 100, fetchedAt },
      { postId: evening.id, platform: 'instagram', likes: 5, shares: 4, reach: 50, fetchedAt },
      { postId: old.id, platform: 'instagram', likes: 99, reach: 999, fetchedAt },
    ]);

    const results = await social.results({ days: 30 });

    expect(results.top.map((p) => [p.id, p.interactions, p.slot])).toEqual([
      [evening.id, 13, 'evening'],
      [morning.id, 10, 'morning'],
    ]);
    expect(results.bySlot).toEqual([
      { slot: 'morning', posts: 1, avgInteractions: 10, avgReach: 100 },
      { slot: 'evening', posts: 1, avgInteractions: 13, avgReach: 50 },
    ]);
    expect((await social.results({ days: 90 })).posts).toBe(3);
  });

  it('kan begrænses til én profil', async () => {
    const da = await social.create({ ...post, bookId: null });
    const en = await social.create({ ...post, bookId: null });
    await db.update(schema.posts).set({ profile: 'en' }).where(eq(schema.posts.id, en.id));
    for (const id of [da.id, en.id]) {
      await db.update(schema.posts).set({ status: 'published', publishedAt: new Date() }).where(eq(schema.posts.id, id));
      await db.insert(schema.postMetrics).values({ postId: id, platform: 'instagram', likes: 1, fetchedAt: new Date() });
    }

    const results = await social.results({ days: 30, profile: 'en' });

    expect(results.top.map((p) => [p.id, p.profile])).toEqual([[en.id, 'en']]);
  });

  it('kan begrænses til én kampagne', async () => {
    const campaign = await social.createCampaign(STAFF, {
      title: 'Jul 2026',
      brief: 'Gaven',
      startsOn: '2026-12-01',
      endsOn: '2026-12-24',
      profiles: ['da'],
    });
    const inCampaign = await social.create({ ...post, bookId: null });
    const outside = await social.create({ ...post, bookId: null });
    await db.update(schema.posts).set({ campaignId: campaign.id }).where(eq(schema.posts.id, inCampaign.id));
    for (const id of [inCampaign.id, outside.id]) {
      await db.update(schema.posts).set({ status: 'published', publishedAt: new Date() }).where(eq(schema.posts.id, id));
      await db.insert(schema.postMetrics).values({ postId: id, platform: 'instagram', likes: 1, fetchedAt: new Date() });
    }

    const results = await social.results({ days: 30, campaign: campaign.id });

    expect(results.top.map((p) => p.id)).toEqual([inCampaign.id]);
  });
  it('tæller betalte køb fra brugere, der kom fra opslaget, men ikke et gavekort udstedt fra admin', async () => {
    const published = await social.create({ ...post, bookId: null });
    await db.update(schema.posts).set({ status: 'published', publishedAt: new Date() }).where(eq(schema.posts.id, published.id));
    await db.insert(schema.postMetrics).values({ postId: published.id, platform: 'facebook', likes: 1, fetchedAt: new Date() });
    await db.update(schema.profiles).set({ sourcePostId: published.id }).where(eq(schema.profiles.id, STAFF));
    const gift = { recipientName: 'Mor', fromName: 'Os', locale: 'da' as const, deliverOn: '2026-12-24', purchaserId: STAFF };
    await db.insert(schema.orders).values({ bookId: BOOK, userId: STAFF, amount: 49900, currency: 'dkk', paidAt: new Date() });
    await db.insert(schema.orders).values({ bookId: BOOK, userId: STAFF, amount: 49900, currency: 'dkk' });
    await db.insert(schema.giftCards).values([
      { ...gift, code: 'GAVE0001', stripeSessionId: 'cs_1', amount: 59900, currency: 'dkk', paidAt: new Date() },
      { ...gift, code: 'GAVE0002', paidAt: new Date(), issueReason: 'press' },
    ]);

    const [top] = (await social.results({ days: 30 })).top;

    expect([top!.purchases, top!.revenue]).toEqual([2, [{ currency: 'dkk', amount: 109800 }]]);
  });
});

describe('kampagner', () => {
  it('tæller kampagnens godkendte og udgivne opslag og lægger tallene for de udgivne sammen', async () => {
    const campaign = await social.createCampaign(STAFF, {
      title: 'Jul 2026',
      brief: 'Gaven',
      profiles: ['da', 'en'],
      startsOn: '2026-12-07',
      endsOn: '2026-12-24',
    });
    expect(campaign.stats).toEqual({ planned: 0, published: 0, interactions: 0, reach: 0 });

    const published = await social.create({ ...post, bookId: null, campaignId: campaign.id });
    await social.create({ ...post, bookId: null, campaignId: campaign.id });
    await social.create({ ...post, status: 'draft', bookId: null, campaignId: campaign.id });
    await social.create({ ...post, bookId: null });
    await db
      .update(schema.posts)
      .set({ status: 'published', publishedAt: new Date() })
      .where(eq(schema.posts.id, published.id));
    await db.insert(schema.postMetrics).values([
      { postId: published.id, platform: 'instagram', likes: 3, saves: 2, reach: 40, fetchedAt: new Date() },
      { postId: published.id, platform: 'facebook', comments: 1, reach: 10, fetchedAt: new Date() },
    ]);

    const [listed] = (await social.campaigns()).items;
    expect(listed!.stats).toEqual({ planned: 2, published: 1, interactions: 8, reach: 50 });
  });
});

const variant = (profile: 'da' | 'en', id: string | null = null) => ({
  id,
  profile,
  caption: `Tekst ${profile}`,
  mediaUrl: `https://example.com/${profile}.jpg`,
  mediaType: 'image' as const,
  carouselUrls: null,
});
const group = {
  scheduledAt: '2026-12-07T06:30:00.000Z',
  platforms: ['instagram' as const],
  bookId: null,
  campaignId: null,
  status: 'draft' as const,
  removeIds: [],
};
const december = { from: '2026-12-01T00:00:00.000Z', to: '2026-12-31T00:00:00.000Z' };

describe('slet et opslag', () => {
  it('sletter begge udgaver, men ikke et opslag, der ligger hos Meta', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    const da = items.find((p) => p.profile === 'da')!;

    // Fejlet, men Instagram nåede at lykkes: opslaget findes hos Meta.
    await db.update(schema.posts).set({ status: 'failed', igMediaId: '17' }).where(eq(schema.posts.id, da.id));
    await expect(social.remove(da.id)).rejects.toBeInstanceOf(ConflictException);

    await db.update(schema.posts).set({ igMediaId: null }).where(eq(schema.posts.id, da.id));
    await social.remove(da.id);
    expect((await social.list(december)).items).toHaveLength(0);
  });

  it('sletter filerne, men ikke en fil, et andet opslag bruger, eller et foto fra biblioteket', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    const en = items.find((p) => p.profile === 'en')!;
    await db
      .update(schema.posts)
      .set({ mediaUrl: 'https://example.com/library/foto.jpg', uneditedMediaUrl: 'https://example.com/2026-12/original.jpg' })
      .where(eq(schema.posts.id, en.id));
    // Et andet opslag bruger den danske udgaves billede.
    await social.create({ ...post, bookId: null, mediaUrl: 'https://example.com/da.jpg' });

    await social.remove(en.id);

    expect(storage.removeMany).toHaveBeenCalledWith(['2026-12/original.jpg']);
  });
});

describe('opslag med to udgaver', () => {
  it('flyttes og godkendes sammen, når den ene udgave rettes', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    expect(items.map((p) => p.profile).sort()).toEqual(['da', 'en']);
    expect(items[0]!.groupId).toBe(items[1]!.groupId);
    const da = items.find((p) => p.profile === 'da')!;

    await social.update(da.id, { ...post, bookId: null, status: 'approved', scheduledAt: '2026-12-08T19:30:00.000Z' });

    const both = (await social.list(december)).items.sort((a, b) => a.profile.localeCompare(b.profile));
    expect(both.map((p) => [p.profile, p.status, p.scheduledAt])).toEqual([
      ['da', 'approved', '2026-12-08T19:30:00.000Z'],
      ['en', 'approved', '2026-12-08T19:30:00.000Z'],
    ]);
  });

  it('sletter en fravalgt udgave, men ikke en udgivet', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    const da = items.find((p) => p.profile === 'da')!;
    const en = items.find((p) => p.profile === 'en')!;

    await db.update(schema.posts).set({ status: 'published' }).where(eq(schema.posts.id, en.id));
    await expect(
      social.saveGroup({ ...group, variants: [variant('da', da.id)], removeIds: [en.id] }),
    ).rejects.toBeInstanceOf(ConflictException);

    await db.update(schema.posts).set({ status: 'draft' }).where(eq(schema.posts.id, en.id));
    const kept = await social.saveGroup({ ...group, variants: [variant('da', da.id)], removeIds: [en.id] });
    expect(kept.items.map((p) => [p.profile, p.groupId])).toEqual([['da', null]]);
    expect((await social.list(december)).items).toHaveLength(1);
  });
});

describe('kommentarer', () => {
  it('kan kun besvares én gang, og et svar på vej venter ikke på os', async () => {
    const published = await social.create({ ...post, bookId: null });
    const [comment] = await db
      .insert(schema.postComments)
      .values({ postId: published.id, platform: 'instagram', metaId: 'ig_1', author: 'mette', body: 'Hvordan virker det?', commentedAt: new Date() })
      .returning();
    const queue = { add: vi.fn() };
    const comments = new CommentsService(db, queue as unknown as Queue);
    expect((await comments.list()).waiting).toBe(1);

    await comments.reply(STAFF, comment!.id, { text: 'Man fortæller med stemmen.' });

    expect(queue.add).toHaveBeenCalledTimes(1);
    expect((await comments.list()).waiting).toBe(0);
    await expect(comments.reply(STAFF, comment!.id, { text: 'Igen' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(comments.dismiss(STAFF, comment!.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
