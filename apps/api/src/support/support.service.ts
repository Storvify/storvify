import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, supportMessages, supportThreads, type Db } from '@storvify/db';
import {
  caseUrl,
  PUBLIC_CONTACT_LIMIT_PER_HOUR,
  SUPPORT_EMAIL,
  SUPPORT_RATE_LIMIT_PER_HOUR,
  supportReplySubject,
  type CreateContactRequest,
  type CreateFeedback,
  type CreatePublicContact,
  type Locale,
} from '@storvify/shared';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { emailOf } from '../db/auth-users';
import { DB } from '../db/db.module';
import { BrevoService } from '../mail/brevo.service';
import { confirmationMail } from './support-mail';
import { SupportThreadsService } from './support-threads.service';

const HOUR_MS = 60 * 60 * 1000;

type SupportTable = typeof feedback | typeof contactRequests;

// Feedback og henvendelser fra appen. Admin læser dem i AdminSupportService.
@Injectable()
export class SupportService {
  // Beskeder fra landingen pr. IP den seneste time. I hukommelsen, fordi api'en
  // kører som én proces, og så IP'en aldrig gemmes.
  private readonly publicSent = new Map<string, number[]>();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly threads: SupportThreadsService,
    private readonly brevo: BrevoService,
  ) {}

  async createFeedback(userId: string, input: CreateFeedback): Promise<void> {
    await this.limit(feedback, userId);
    const locale = await this.locale(userId);
    await this.db.insert(feedback).values({
      userId,
      locale,
      topics: [...new Set(input.topics)],
      message: input.message,
      mayContact: input.mayContact,
    });
  }

  // Henvendelsen bliver en sag (tråd) med beskeden som første besked. Emnet
  // er "Din henvendelse #<nummer>" på brugerens sprog. Kunden får en
  // bekræftelse med link til sagen; fejler Brevo, findes sagen alligevel.
  // Navnet står kun i mailen, når den går til login-mailen, så formularen ikke
  // kan bruges til at sende egen tekst fra support@ til fremmede.
  async createContactRequest(userId: string, input: CreateContactRequest): Promise<{ threadId: string; number: number }> {
    await this.limit(contactRequests, userId);
    const locale = await this.locale(userId);
    const thread = await this.db.transaction(async (tx) => {
      const [request] = await tx
        .insert(contactRequests)
        .values({ userId, locale, ...input })
        .returning({ id: contactRequests.id });
      const thread = await this.threads.create(tx, {
        origin: 'contact',
        customerEmail: input.email,
        customerName: input.name,
        userId,
        contactRequestId: request!.id,
        subject: '',
        locale,
      });
      const subject = supportReplySubject(locale, 'contact', thread.number);
      await tx.update(supportThreads).set({ subject }).where(eq(supportThreads.id, thread.id));
      await tx.insert(supportMessages).values({
        threadId: thread.id,
        direction: 'in',
        status: 'received',
        fromEmail: input.email,
        fromName: input.name,
        subject,
        body: input.message,
      });
      return thread;
    });
    const login = await emailOf(this.db, userId);
    const toLogin = login?.toLowerCase() === input.email.trim().toLowerCase();
    const mail = confirmationMail(locale, {
      name: toLogin ? input.name : null,
      number: thread.number,
      url: caseUrl(thread.number),
    });
    await this.brevo.send({ to: input.email, ...mail, replyTo: SUPPORT_EMAIL });
    return { threadId: thread.id, number: thread.number };
  }

  // Kontaktformularen på landingen. Mailen er ikke bekræftet, så sagen kobles
  // aldrig til en konto, selvom mailen findes; ellers kunne en fremmed skrive
  // i kundens sager i appen. Af samme grund sendes ingen bekræftelse, så
  // formularen ikke kan bruges til at sende mails til andre.
  async createPublicContact(ip: string, input: CreatePublicContact): Promise<void> {
    if (input.website) return;
    this.limitPublic(ip);
    await this.db.transaction(async (tx) => {
      const thread = await this.threads.create(tx, {
        origin: 'contact',
        customerEmail: input.email,
        customerName: input.name,
        subject: '',
        locale: input.locale,
      });
      const subject = supportReplySubject(input.locale, 'contact', thread.number);
      await tx.update(supportThreads).set({ subject }).where(eq(supportThreads.id, thread.id));
      await tx.insert(supportMessages).values({
        threadId: thread.id,
        direction: 'in',
        status: 'received',
        fromEmail: input.email,
        fromName: input.name,
        subject,
        body: input.message,
      });
    });
  }

  private limitPublic(ip: string): void {
    const since = Date.now() - HOUR_MS;
    for (const [key, times] of this.publicSent) {
      if (times.at(-1)! <= since) this.publicSent.delete(key);
    }
    const recent = (this.publicSent.get(ip) ?? []).filter((time) => time > since);
    if (recent.length >= PUBLIC_CONTACT_LIMIT_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.publicSent.set(ip, [...recent, Date.now()]);
  }

  // Højst SUPPORT_RATE_LIMIT_PER_HOUR af hver slags pr. bruger den seneste time.
  private async limit(table: SupportTable, userId: string): Promise<void> {
    const [row] = await this.db
      .select({ count: count() })
      .from(table)
      .where(and(eq(table.userId, userId), gt(table.createdAt, sql`now() - interval '1 hour'`)));
    if ((row?.count ?? 0) >= SUPPORT_RATE_LIMIT_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  // Sproget brugeren bruger appen på, så vi kan svare på samme sprog.
  private async locale(userId: string): Promise<Locale> {
    const [profile] = await this.db.select({ locale: profiles.locale }).from(profiles).where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();
    return profile.locale;
  }
}
