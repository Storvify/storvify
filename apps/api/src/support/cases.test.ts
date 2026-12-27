import { PGlite } from '@electric-sql/pglite';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import {
  adminActions,
  deleteExpiredThreads,
  feedback,
  profiles,
  supportMessages,
  supportThreads,
  type Db,
} from '@storvify/db';
import * as schema from '@storvify/db';
import {
  PUBLIC_CONTACT_LIMIT_PER_HOUR,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_EMAIL,
  SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR,
  SUPPORT_RATE_LIMIT_PER_HOUR,
  type CreateCase,
} from '@storvify/shared';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminSupportService } from './admin-support.service';
import type { BrevoService, SupportMail } from '../mail/brevo.service';
import { CasesService } from './cases.service';
import { SupportThreadsService } from './support-threads.service';
import type { SupportStorage } from './support-storage';
import { SupportService } from './support.service';

vi.mock('varlock/env', () => ({ ENV: { APP_URL: 'http://app.test' } }));

// Kundens sager under Hjælp mod en rigtig Postgres i processen. auth.users
// ejes af Supabase og laves her i hånden med de kolonner, vi læser.

const ANNA = '00000000-0000-4000-8000-000000000001';
const BO = '00000000-0000-4000-8000-000000000002';
const STAFF = '00000000-0000-4000-8000-000000000003';

let db: Db;
let threads: SupportThreadsService;
let cases: CasesService;
let support: SupportService;
let sent: SupportMail[];
let brevoFails: boolean;

const brevo = {
  send: async (mail: SupportMail) => {
    if (brevoFails) return null;
    sent.push(mail);
    return `brevo-${sent.length}@smtp-relay.mailin.fr`;
  },
} as unknown as BrevoService;

// Bucket'en som et Map: sti → indhold.
let files: Map<string, Buffer>;
const storage = {
  upload: async (path: string, file: Buffer) => void files.set(path, file),
  signedUrl: async (path: string) => `https://storage.test/${path}`,
  download: async (path: string) => files.get(path)!,
  remove: async (paths: string[]) => paths.forEach((path) => files.delete(path)),
} as unknown as SupportStorage;

const pdf = { name: 'kvittering.pdf', mimeType: 'application/pdf', file: Buffer.from('%PDF-1.4') };

const request: CreateCase = {
  name: 'Anna',
  email: 'anna@example.com',
  topic: 'payment',
  message: 'Trukket to gange',
};

beforeEach(async () => {
  sent = [];
  brevoFails = false;
  files = new Map();
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create role anon;
    create role service_role;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${ANNA}', 'anna@example.com'), ('${BO}', 'bo@example.com'), ('${STAFF}', 'os@storvify.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema as Record<string, unknown>, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  await db.insert(profiles).values([{ id: ANNA }, { id: BO }, { id: STAFF }]);
  threads = new SupportThreadsService(db, brevo, storage);
  support = new SupportService(db, threads, brevo);
  cases = new CasesService(db, support, threads, storage);
});

/** Id'et på tråden bag et sagsnummer, til admin-kaldene. */
async function threadId(number: number): Promise<string> {
  const rows = await db.select().from(supportThreads);
  return rows.find((row) => row.number === number)!.id;
}

describe('kundens sager', () => {
  it('kunden ser kun sine egne henvendelser og mails, ikke feedback-tråde', async () => {
    const contact = await cases.create(ANNA, request);
    const mail = await threads.create(db, {
      origin: 'mail',
      customerEmail: 'anna@example.com',
      userId: ANNA,
      subject: 'Login',
    });
    const [fb] = await db
      .insert(feedback)
      .values({ userId: ANNA, message: 'Ros', mayContact: true, locale: 'da' })
      .returning();
    await threads.replyToFeedback(fb!.id, STAFF, { subject: 'Tak', body: 'Tak' });
    await cases.create(BO, { ...request, name: 'Bo', email: 'bo@example.com' });

    expect((await cases.list(ANNA)).map((c) => c.number)).toEqual([mail.number, contact.number]);
  });

  it('en andens sag, en feedback-tråd og en ukendt sag giver 404', async () => {
    const bo = await cases.create(BO, request);
    const [fb] = await db
      .insert(feedback)
      .values({ userId: ANNA, message: 'Ros', mayContact: true, locale: 'da' })
      .returning();
    const feedbackThread = await threads.replyToFeedback(fb!.id, STAFF, {
      subject: 'Tak',
      body: 'Tak',
    });

    await expect(cases.detail(ANNA, bo.number)).rejects.toBeInstanceOf(NotFoundException);
    await expect(cases.detail(ANNA, feedbackThread.number)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(cases.detail(ANNA, 99999)).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      cases.reply(ANNA, bo.number, { body: 'Hej', attachmentIds: [] }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('status følger seneste synlige besked og lukning', async () => {
    const created = await cases.create(ANNA, request);
    expect(created.status).toBe('waiting');
    const id = await threadId(created.number);
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Vi har refunderet' });
    expect((await cases.detail(ANNA, created.number)).status).toBe('answered');
    await threads.update(id, STAFF, { closed: true });
    expect((await cases.detail(ANNA, created.number)).status).toBe('closed');
  });

  it('en fejlet udgående besked vises ikke for kunden', async () => {
    const created = await cases.create(ANNA, request);
    brevoFails = true;
    await threads.reply(await threadId(created.number), STAFF, { subject: 'Re', body: 'Svar' });

    const detail = await cases.detail(ANNA, created.number);
    expect(detail.messages.map((m) => m.direction)).toEqual(['in']);
    expect(detail.status).toBe('waiting');
  });

  it('vores svar viser medarbejderens fornavn, aldrig mailen', async () => {
    const created = await cases.create(ANNA, request);
    await threads.reply(await threadId(created.number), STAFF, { subject: 'Re', body: 'Svar' });
    // Uden navn i profilen viser admin mailen (os@storvify.com); kunden får intet navn.
    expect((await cases.detail(ANNA, created.number)).messages.map((m) => m.staffName)).toEqual([
      null,
      null,
    ]);

    await db.update(profiles).set({ name: 'Tobias Hansen' }).where(eq(profiles.id, STAFF));
    expect((await cases.detail(ANNA, created.number)).messages.map((m) => m.staffName)).toEqual([
      null,
      'Tobias',
    ]);
  });

  it('nyt svar er ulæst, indtil kunden åbner sagen', async () => {
    const created = await cases.create(ANNA, request);
    expect(created.unread).toBe(false);
    await threads.reply(await threadId(created.number), STAFF, { subject: 'Re', body: 'Svar' });
    expect((await cases.list(ANNA))[0]!.unread).toBe(true);
    await cases.detail(ANNA, created.number);
    expect((await cases.list(ANNA))[0]!.unread).toBe(false);
  });

  it('kundens svar gør sagen ny i admin', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Svar' });

    const detail = await cases.reply(ANNA, created.number, { body: 'Det hjalp ikke', attachmentIds: [] });
    expect(detail.messages.map((m) => m.text)).toEqual(['Trukket to gange', 'Svar', 'Det hjalp ikke']);
    const admin = await threads.detail(id);
    expect(admin.readAt).toBeNull();
    expect(admin.handledAt).toBeNull();
  });

  it('kunden kan højst sende SUPPORT_RATE_LIMIT_PER_HOUR beskeder fra appen i timen', async () => {
    // Den første besked i sagen tæller med.
    const created = await cases.create(ANNA, request);
    for (let i = 1; i < SUPPORT_RATE_LIMIT_PER_HOUR; i++) {
      await cases.reply(ANNA, created.number, { body: `Svar ${i}`, attachmentIds: [] });
    }
    await expect(
      cases.reply(ANNA, created.number, { body: 'En for meget', attachmentIds: [] }),
    ).rejects.toBeInstanceOf(HttpException);
  });
});

describe('vedhæftede filer', () => {
  it('en vedhæftning kommer med på beskeden og kan hentes af kunden og admin', async () => {
    const created = await cases.create(ANNA, request);
    const attachment = await cases.upload(ANNA, created.number, pdf);
    expect(attachment).toMatchObject({
      name: 'kvittering.pdf',
      mimeType: 'application/pdf',
      size: 8,
    });
    expect(files.size).toBe(1);

    const detail = await cases.reply(ANNA, created.number, {
      body: 'Se vedhæftet',
      attachmentIds: [attachment.id],
    });
    expect(detail.messages.at(-1)!.attachments.map((a) => a.id)).toEqual([attachment.id]);
    const admin = await threads.detail(await threadId(created.number));
    expect(admin.messages.at(-1)!.attachments.map((a) => a.id)).toEqual([attachment.id]);

    const path = [...files.keys()][0];
    expect((await cases.attachmentUrl(ANNA, attachment.id)).url).toBe(
      `https://storage.test/${path}`,
    );
    expect((await cases.staffAttachmentUrl(attachment.id)).url).toBe(
      `https://storage.test/${path}`,
    );
  });

  it('en vedhæftning fra en anden tråd eller én, der allerede er brugt, afvises', async () => {
    const first = await cases.create(ANNA, request);
    const second = await cases.create(ANNA, request);
    const foreign = await cases.upload(ANNA, second.number, pdf);
    await expect(
      cases.reply(ANNA, first.number, { body: 'x', attachmentIds: [foreign.id] }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const own = await cases.upload(ANNA, first.number, pdf);
    await cases.reply(ANNA, first.number, { body: 'x', attachmentIds: [own.id] });
    await expect(
      cases.reply(ANNA, first.number, { body: 'igen', attachmentIds: [own.id] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('en anden kunde får ikke en URL til filen og kan ikke uploade til sagen', async () => {
    const created = await cases.create(ANNA, request);
    const attachment = await cases.upload(ANNA, created.number, pdf);
    await expect(cases.attachmentUrl(BO, attachment.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(cases.upload(BO, created.number, pdf)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('forkert filtype, tom fil og for stor fil afvises', async () => {
    const created = await cases.create(ANNA, request);
    await expect(
      cases.upload(ANNA, created.number, { ...pdf, mimeType: 'text/html' }),
    ).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
    await expect(
      cases.upload(ANNA, created.number, { ...pdf, file: Buffer.alloc(0) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      cases.upload(ANNA, created.number, {
        ...pdf,
        file: Buffer.alloc(SUPPORT_ATTACHMENT_MAX_BYTES + 1),
      }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(files.size).toBe(0);
  });
});

// Kunden er en rigtig person, også når vi svarer fra en lokal admin.
describe('mails med link til sagen', () => {
  it('en ny sag sender en bekræftelse med link til sagen', async () => {
    const created = await cases.create(ANNA, request);

    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe('anna@example.com');
    expect(sent[0]!.subject).toContain(`#${created.number}`);
    expect(sent[0]!.body).toContain(`https://my.storvify.com/help/cases/${created.number}`);
    expect(sent[0]!.replyTo).toBe(SUPPORT_EMAIL);
    // Bekræftelsen er ikke en besked i sagen.
    expect((await cases.detail(ANNA, created.number)).messages).toHaveLength(1);
  });

  it('vores svar har hele teksten og link til sagen, men den gemte besked har ikke linket', async () => {
    const created = await cases.create(ANNA, request);
    await threads.reply(await threadId(created.number), STAFF, {
      subject: 'Re',
      body: 'Vi har refunderet',
    });

    const reply = sent.at(-1)!;
    expect(reply.body).toContain('Vi har refunderet');
    expect(reply.body).toContain(`https://my.storvify.com/help/cases/${created.number}`);
    const detail = await cases.detail(ANNA, created.number);
    expect(detail.messages.at(-1)!.text).toBe('Vi har refunderet');
  });

  it('en adresse i vores svar kan klikkes på, og resten er ren tekst', async () => {
    const created = await cases.create(ANNA, request);
    await threads.reply(await threadId(created.number), STAFF, {
      subject: 'Re',
      body: 'Se <b>her</b>:\nhttps://storvify.com/hjaelp?a=1&b=2.',
    });
    expect(sent.at(-1)!.html).toContain('Se &lt;b&gt;her&lt;/b&gt;:<br><a href="https://storvify.com/hjaelp?a=1&amp;b=2"');
  });

  it('svar på en mail fra en ukendt afsender har intet link', async () => {
    const thread = await threads.create(db, {
      origin: 'mail',
      customerEmail: 'fremmed@example.com',
      subject: 'Hej',
    });
    await threads.reply(thread.id, STAFF, { subject: 'Re: Hej', body: 'Svar' });
    expect(sent.at(-1)!.body).toBe('Svar');
  });

  it('sagen oprettes, selv om bekræftelsen ikke kan sendes', async () => {
    brevoFails = true;
    const created = await cases.create(ANNA, request);
    expect((await cases.list(ANNA)).map((c) => c.number)).toEqual([created.number]);
  });
});

describe('billeder fra admin', () => {
  it('et billede sendes med vores svar, og kunden kan se det i sin sag', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    const image = await threads.upload(id, { name: 'skærm.png', mimeType: 'image/png', file: Buffer.from('png') });
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Se billedet', attachmentIds: [image.id] });

    expect(sent.at(-1)!.attachments).toEqual([{ name: 'skærm.png', content: Buffer.from('png') }]);
    const detail = await cases.detail(ANNA, created.number);
    expect(detail.messages.at(-1)!.attachments.map((a) => a.id)).toEqual([image.id]);
    expect((await cases.attachmentUrl(ANNA, image.id)).url).toContain(image.id);
  });

  it('vi kan kun sende billeder, Brevo kan vedhæfte', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    await expect(threads.upload(id, pdf)).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
  });
});

describe('besvaret og ulæst', () => {
  it('et sendt svar gør sagen besvaret, og ulæst gør den ny igen', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Svar' });
    expect((await threads.list({ status: 'handled', offset: 0 })).items.map((t) => t.id)).toEqual([id]);

    await threads.update(id, STAFF, { read: false });
    expect((await threads.list({ status: 'new', offset: 0 })).items.map((t) => t.id)).toEqual([id]);
    expect(await threads.newCount()).toBe(1);
    expect((await threads.detail(id)).handledAt).not.toBeNull();
  });
});

describe('luk og genåbn', () => {
  it('en lukket sag vises under Lukket og tæller ikke som ny', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    expect(await threads.newCount()).toBe(1);
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Svar' });
    await threads.update(id, STAFF, { closed: true });
    expect((await threads.list({ status: 'handled', offset: 0 })).items).toEqual([]);

    expect(await threads.newCount()).toBe(0);
    expect((await threads.list({ status: 'new', offset: 0 })).items).toEqual([]);
    expect((await threads.list({ status: 'closed', offset: 0 })).items.map((t) => t.id)).toEqual([
      id,
    ]);
    await threads.update(id, STAFF, { closed: false });
    expect((await threads.list({ status: 'closed', offset: 0 })).items).toEqual([]);
  });

  it('kundens svar i appen genåbner en lukket sag', async () => {
    const created = await cases.create(ANNA, request);
    await threads.update(await threadId(created.number), STAFF, { closed: true });
    const detail = await cases.reply(ANNA, created.number, { body: 'Igen', attachmentIds: [] });
    expect(detail.status).toBe('waiting');
  });

  it('vores svar i en lukket sag genåbner den', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    await threads.update(id, STAFF, { closed: true });
    const admin = await threads.reply(id, STAFF, { subject: 'Re', body: 'En ting mere' });
    expect(admin.closedAt).toBeNull();
  });
});

describe('misbrug', () => {
  it('kunden kan højst uploade SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR filer i timen', async () => {
    const created = await cases.create(ANNA, request);
    for (let i = 0; i < SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR; i++)
      await cases.upload(ANNA, created.number, pdf);
    await expect(cases.upload(ANNA, created.number, pdf)).rejects.toBeInstanceOf(HttpException);
    expect(files.size).toBe(SUPPORT_ATTACHMENT_UPLOADS_PER_HOUR);
  });

  it('en bekræftelse til en anden mail end login-mailen har ikke kundens navn med', async () => {
    await cases.create(ANNA, {
      ...request,
      name: 'Klik her: evil.example',
      email: 'fremmed@example.com',
    });
    expect(sent[0]!.to).toBe('fremmed@example.com');
    expect(sent[0]!.body).not.toContain('evil.example');
  });

  it('en bekræftelse til login-mailen hilser med navnet', async () => {
    await cases.create(ANNA, { ...request, email: 'ANNA@example.com' });
    expect(sent[0]!.body).toContain('Anna');
  });
});

describe('kontaktformularen på landingen', () => {
  const message = { name: 'Anna', email: 'anna@example.com', message: 'Hej', locale: 'da' as const, website: '' };

  it('bliver en sag i admin, men ikke i kontoen med samme mail, og sender ingen mail', async () => {
    await support.createPublicContact('1.1.1.1', message);
    const { items } = await threads.list({ offset: 0 });
    expect(items).toMatchObject([{ customerEmail: 'anna@example.com', userId: null, preview: 'Hej' }]);
    expect(await cases.list(ANNA)).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('gemmer intet, når det skjulte felt er udfyldt', async () => {
    await support.createPublicContact('1.1.1.1', { ...message, website: 'https://spam.example' });
    expect((await threads.list({ offset: 0 })).total).toBe(0);
  });

  it('afviser for mange fra samme IP, men ikke fra en anden', async () => {
    for (let i = 0; i < PUBLIC_CONTACT_LIMIT_PER_HOUR; i++) await support.createPublicContact('1.1.1.1', message);
    await expect(support.createPublicContact('1.1.1.1', message)).rejects.toMatchObject({ status: 429 });
    await expect(support.createPublicContact('2.2.2.2', message)).resolves.toBeUndefined();
  });
});

describe('sletning af gamle tråde', () => {
  it('sletter kun tråde uden konto, hvis seneste besked er for gammel', async () => {
    const add = async (subject: string, userId: string | null, age: string) => {
      const thread = await threads.create(db, { origin: 'mail', customerEmail: 'x@example.com', userId, subject });
      await db
        .update(supportThreads)
        .set({ createdAt: sql`now() - interval '3 years'`, lastMessageAt: sql`now() - ${age}::interval` })
        .where(eq(supportThreads.id, thread.id));
    };
    await add('gammel uden konto', null, '12 months 1 day');
    await add('nyere svar', null, '11 months');
    await add('gammel med konto', ANNA, '2 years');

    expect(await deleteExpiredThreads(db, 12)).toBe(1);
    const left = await db.select({ subject: supportThreads.subject }).from(supportThreads);
    expect(left.map((row) => row.subject).sort()).toEqual(['gammel med konto', 'nyere svar']);
  });
});

describe('feedback fra en besked i en sag', () => {
  const input = { topics: ['book' as const], message: 'Kapitlerne er for korte' };

  /** Id'et på kundens første besked i sagen. */
  async function customerMessage(number: number): Promise<string> {
    const detail = await threads.detail(await threadId(number));
    return detail.messages.find((m) => m.direction === 'in')!.id;
  }

  it('en kundebesked bliver til feedback med link til sagen, og beskeden får et mærke', async () => {
    const created = await cases.create(ANNA, request);
    const admin = new AdminSupportService(db, threads);
    const { id } = await admin.createFromMessage(await customerMessage(created.number), STAFF, input);

    const [item] = (await admin.feedback({ offset: 0 })).items;
    expect(item).toMatchObject({
      id,
      message: input.message,
      topics: ['book'],
      mayContact: false,
      user: { id: ANNA },
      source: { threadNumber: created.number },
    });
    expect(item!.readAt).not.toBeNull();
    const detail = await threads.detail(await threadId(created.number));
    expect(detail.messages.find((m) => m.direction === 'in')!.feedbackId).toBe(id);
  });

  it('samme besked kan kun blive til feedback én gang', async () => {
    const created = await cases.create(ANNA, request);
    const admin = new AdminSupportService(db, threads);
    const messageId = await customerMessage(created.number);
    await admin.createFromMessage(messageId, STAFF, input);
    await expect(admin.createFromMessage(messageId, STAFF, input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('vores eget svar kan ikke blive til feedback', async () => {
    const created = await cases.create(ANNA, request);
    const reply = await threads.reply(await threadId(created.number), STAFF, { subject: 'Re', body: 'Tak' });
    const ours = reply.messages.find((m) => m.direction === 'out')!.id;
    await expect(new AdminSupportService(db, threads).createFromMessage(ours, STAFF, input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('en mail fra en ukendt afsender kan blive til feedback uden bruger', async () => {
    const thread = await threads.create(db, { origin: 'mail', customerEmail: 'ukendt@example.com', subject: 'Idé' });
    const [message] = await db
      .insert(supportMessages)
      .values({ threadId: thread.id, direction: 'in', status: 'received', fromEmail: 'ukendt@example.com', subject: 'Idé', body: 'Lav en app' })
      .returning();
    const admin = new AdminSupportService(db, threads);
    await admin.createFromMessage(message!.id, STAFF, input);
    expect((await admin.feedback({ offset: 0 })).items[0]).toMatchObject({ user: null, source: { threadNumber: thread.number } });
  });

  it('slettes sagen, slettes feedbacken med', async () => {
    const created = await cases.create(ANNA, request);
    const admin = new AdminSupportService(db, threads);
    await admin.createFromMessage(await customerMessage(created.number), STAFF, input);
    await db.delete(supportThreads).where(eq(supportThreads.id, await threadId(created.number)));
    expect(await db.select().from(feedback)).toHaveLength(0);
  });
});

describe('søgning i henvendelser', () => {
  it('finder sager på nummer, navn og tekst i en besked, og kun dem', async () => {
    const anna = await cases.create(ANNA, request);
    const bo = await cases.create(BO, { ...request, name: 'Bo', email: 'bo@example.com', message: 'Lydbogen hakker' });
    const found = async (q: string) => (await threads.list({ q, offset: 0 })).items.map((item) => item.number);

    expect(await found(`#${anna.number}`)).toEqual([anna.number]);
    expect(await found('bo@EXAMPLE')).toEqual([bo.number]);
    expect(await found('hakker')).toEqual([bo.number]);
    expect(await found('100%')).toEqual([]);
  });
});

describe('admin-loggen', () => {
  it('det, vi gør i en sag, står i loggen med hvem og kunden, men at åbne den gør ikke', async () => {
    const created = await cases.create(ANNA, request);
    const id = await threadId(created.number);
    await threads.update(id, STAFF, { read: true });
    await threads.reply(id, STAFF, { subject: 'Re', body: 'Tak' });
    await threads.update(id, STAFF, { closed: true });
    await threads.update(id, STAFF, { closed: false, read: false });

    const rows = await db.select().from(adminActions).orderBy(adminActions.createdAt);
    expect(rows.map((row) => row.action)).toEqual([
      'thread_replied',
      'thread_closed',
      'thread_reopened',
      'thread_marked_unread',
    ]);
    expect(rows.every((row) => row.staffId === STAFF && row.customerId === ANNA && row.targetId === id)).toBe(true);
  });
});

describe('arkiveret feedback', () => {
  it('forsvinder fra listen, tallene, emnerne og ulæste, ligger under Arkiveret og kan hentes frem', async () => {
    const admin = new AdminSupportService(db, threads);
    const [kept, archived] = await db
      .insert(feedback)
      .values([
        { userId: ANNA, topics: ['book'], message: 'Fin', mayContact: false, locale: 'da' },
        { userId: ANNA, topics: ['app'], message: 'Støj', mayContact: false, locale: 'da' },
      ])
      .returning();
    await admin.archiveFeedback(archived!.id, STAFF, true);

    const list = await admin.feedback({ offset: 0 });
    expect(list.items.map((item) => item.id)).toEqual([kept!.id]);
    expect(list.stats).toMatchObject({ total: 1, unread: 1, topics: [{ topic: 'book', count: 1 }] });
    expect((await admin.unread()).feedback).toBe(1);
    expect((await admin.feedback({ offset: 0, archived: true })).items.map((item) => item.id)).toEqual([archived!.id]);

    await admin.archiveFeedback(archived!.id, STAFF, false);
    expect((await admin.feedback({ offset: 0 })).total).toBe(2);
    expect((await db.select().from(adminActions)).map((row) => row.action)).toEqual([
      'feedback_archived',
      'feedback_restored',
    ]);
  });
});
