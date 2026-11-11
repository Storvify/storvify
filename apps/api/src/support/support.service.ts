import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, supportMessages, supportThreads, type Db } from '@storvify/db';
import {
  caseUrl,
  replyAddress,
  SUPPORT_RATE_LIMIT_PER_HOUR,
  supportReplySubject,
  type CreateContactRequest,
  type CreateFeedback,
  type Locale,
} from '@storvify/shared';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { authUsersWithEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { BrevoService } from './brevo.service';
import { confirmationMail } from './support-mail';
import { SupportThreadsService } from './support-threads.service';

type SupportTable = typeof feedback | typeof contactRequests;

// Feedback og henvendelser fra appen. Admin læser dem i AdminSupportService.
@Injectable()
export class SupportService {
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
    const [login] = await this.db
      .select({ email: authUsersWithEmail.email })
      .from(authUsersWithEmail)
      .where(eq(authUsersWithEmail.id, userId));
    const toLogin = login?.email?.toLowerCase() === input.email.trim().toLowerCase();
    const mail = confirmationMail(locale, {
      name: toLogin ? input.name : null,
      number: thread.number,
      url: caseUrl(ENV.APP_URL, thread.number),
    });
    await this.brevo.send({ to: input.email, ...mail, replyTo: replyAddress(thread.replyToken) });
    return { threadId: thread.id, number: thread.number };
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
