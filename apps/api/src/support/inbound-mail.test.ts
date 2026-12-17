import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { feedback, profiles, supportMessages, supportThreads, type Db } from '@storvify/db';
import { replyAddress, type InboundMail } from '@storvify/shared';
import { eq, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BrevoService } from '../mail/brevo.service';
import { InboundMailService } from './inbound-mail.service';
import { hasInboundSecret } from './inbound-secret';
import { SupportThreadsService } from './support-threads.service';
import type { SupportStorage } from './support-storage';

// Reglerne for POST /inbound-mail (#58) mod en rigtig Postgres i processen.
// auth.users ejes af Supabase og laves her i hånden med de kolonner, vi læser.

const USER_ID = '00000000-0000-4000-8000-000000000001';
const STAFF_ID = '00000000-0000-4000-8000-000000000002';

let db: Db;
let threads: SupportThreadsService;
let inbound: InboundMailService;
let nextBrevoId = 0;

const brevo = {
  send: async () => `brevo-${++nextBrevoId}@smtp-relay.mailin.fr`,
} as unknown as BrevoService;

function mail(overrides: Partial<InboundMail> = {}): InboundMail {
  return {
    to: 'support@storvify.com',
    from: 'kunde@example.com',
    fromName: 'Kunde',
    subject: 'Spørgsmål',
    text: 'Hej',
    html: null,
    messageId: `<${crypto.randomUUID()}@mail.example.com>`,
    inReplyTo: null,
    references: [],
    senderVerified: true,
    ...overrides,
  };
}

async function threadCount() {
  return (await db.select().from(supportThreads)).length;
}

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    -- profiles har RLS-policies, der bruger Supabases rolle og auth.uid().
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${USER_ID}', 'Kunde@Example.com'), ('${STAFF_ID}', 'os@storvify.com');
  `);
  // Tabellerne laves fra Drizzle-skemaet med samme casing som createDb.
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  // Alle brugere har en profil, som loggen over vores handlinger peger på.
  await db.insert(profiles).values([{ id: USER_ID }, { id: STAFF_ID }]);
  // Lageret bruges kun til vedhæftninger, som indgående mails ikke har her.
  threads = new SupportThreadsService(db, brevo, {} as SupportStorage);
  inbound = new InboundMailService(db, threads);
});

/** En tråd, vi har svaret i, og vores udgående besked. */
async function answeredThread() {
  const thread = await threads.create(db, { origin: 'mail', customerEmail: 'kunde@example.com', subject: 'Hej' });
  const detail = await threads.reply(thread.id, STAFF_ID, { subject: 'Re: Hej', body: 'Svar fra os' });
  const [out] = await db.select().from(supportMessages);
  return { thread, detail, outgoingId: out!.messageId! };
}

describe('indgående mail', () => {
  it('et svar til reply-adressen lander i tråden via tokenet', async () => {
    const { thread } = await answeredThread();
    const result = await inbound.receive(mail({ to: `Storvify <${replyAddress(thread.replyToken).toUpperCase()}>` }));
    expect(result).toBe('token');
    const detail = await threads.detail(thread.id);
    expect(detail.messages.map((m) => m.direction)).toEqual(['out', 'in']);
    // Et nyt svar fra kunden gør tråden ny igen.
    expect(detail.handledAt).toBeNull();
  });

  it('uden token findes tråden via In-Reply-To mod vores udgående Message-ID', async () => {
    const { thread, outgoingId } = await answeredThread();
    const result = await inbound.receive(mail({ inReplyTo: `<${outgoingId}>` }));
    expect(result).toBe('reply');
    expect((await threads.detail(thread.id)).messages).toHaveLength(2);
  });

  it('en ukendt afsender giver en ny tråd, koblet til brugeren med samme mail', async () => {
    const result = await inbound.receive(mail({ from: 'kunde@example.com' }));
    expect(result).toBe('new');
    const [thread] = await db.select().from(supportThreads);
    expect(thread).toMatchObject({ origin: 'mail', customerEmail: 'kunde@example.com', userId: USER_ID });
  });

  it('uden token og headere lander mailen i afsenderens seneste åbne tråd', async () => {
    const open = await threads.create(db, { origin: 'contact', customerEmail: 'Kunde@Example.com', subject: 'Åben' });
    // En nyere, men lukket tråd tæller ikke.
    const closed = await threads.create(db, { origin: 'mail', customerEmail: 'kunde@example.com', subject: 'Lukket' });
    await db.update(supportThreads).set({ closedAt: new Date() }).where(eq(supportThreads.id, closed.id));

    const result = await inbound.receive(mail({ from: 'kunde@example.com' }));
    expect(result).toBe('open');
    expect((await threads.detail(open.id)).messages).toHaveLength(1);
    expect(await threadCount()).toBe(2);
  });

  it('en afsender, Cloudflare ikke har bekræftet, kommer hverken i kundens åbne sag eller på kontoen', async () => {
    const open = await threads.create(db, { origin: 'contact', customerEmail: 'kunde@example.com', subject: 'Åben' });

    const result = await inbound.receive(mail({ from: 'kunde@example.com', senderVerified: false }));
    expect(result).toBe('new');
    expect((await threads.detail(open.id)).messages).toHaveLength(0);
    const [spoofed] = await db.select().from(supportThreads).where(ne(supportThreads.id, open.id));
    expect(spoofed).toMatchObject({ customerEmail: 'kunde@example.com', userId: null });
  });

  it('et svar på en feedback bliver på Feedback og kommer aldrig ind under Henvendelser', async () => {
    const [fb] = await db
      .insert(feedback)
      .values({ userId: USER_ID, message: 'Ros', mayContact: true, locale: 'da', readAt: new Date() })
      .returning();
    const detail = await threads.replyToFeedback(fb!.id, STAFF_ID, { subject: 'Tak', body: 'Tak for din feedback' });
    const [thread] = await db.select().from(supportThreads).where(eq(supportThreads.id, detail.id));
    await inbound.receive(mail({ to: replyAddress(thread!.replyToken) }));

    expect((await threads.list({ offset: 0 })).items).toEqual([]);
    expect(await threads.newCount()).toBe(0);
    const [after] = await db.select().from(feedback).where(eq(feedback.id, fb!.id));
    expect(after!.readAt).toBeNull();
  });

  it('kundens svar på mail genåbner en lukket sag', async () => {
    const { thread } = await answeredThread();
    await threads.update(thread.id, STAFF_ID, { closed: true });
    await inbound.receive(mail({ to: replyAddress(thread.replyToken) }));
    expect((await threads.detail(thread.id)).closedAt).toBeNull();
  });

  it('den samme mail to gange gemmes kun én gang', async () => {
    const once = mail();
    expect(await inbound.receive(once)).toBe('new');
    expect(await inbound.receive(once)).toBe('duplicate');
    expect(await threadCount()).toBe(1);
    expect(await db.select().from(supportMessages)).toHaveLength(1);
  });

  it('kun den rigtige secret giver adgang', () => {
    expect(hasInboundSecret('Bearer rigtig', 'rigtig')).toBe(true);
    expect(hasInboundSecret('Bearer forkert', 'rigtig')).toBe(false);
    expect(hasInboundSecret(undefined, 'rigtig')).toBe(false);
  });
});
