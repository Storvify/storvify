import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  adminActions,
  contactRequests,
  feedback,
  profiles,
  supportAttachments,
  supportMessages,
  supportThreads,
  type Db,
} from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  caseUrl,
  StaffAttachmentMimeSchema,
  SUPPORT_EMAIL,
  type AdminAction,
  type AdminFeedbackThread,
  type AdminThread,
  type AdminThreadDetail,
  type AdminThreadFilter,
  type AdminThreadList,
  type ContactStatus,
  type Locale,
  type SendSupportMessage,
  type SupportAttachment,
  type SupportMessage,
  type SupportThreadOrigin,
  type UpdateAdminThread,
} from '@storvify/shared';
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import EmailReplyParser from 'email-reply-parser';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { attachToMessage, saveAttachment, type UploadedFile } from './attachments';
import { BrevoService } from './brevo.service';
import { SupportStorage } from './support-storage';
import { replyFooter } from './support-mail';

/** Db eller en transaktion fra db.transaction(). */
export type Tx = Db | Parameters<Parameters<Db['transaction']>[0]>[0];

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Tråde om en feedback hører til Feedback og vises aldrig under Henvendelser.
const notFeedback = ne(supportThreads.origin, 'feedback');

// Status udledes af tidsstemplerne: lukket vinder over ulæst, der vinder over
// besvaret, der vinder over læst. Så kan en besvaret sag sættes tilbage til ulæst.
const open = isNull(supportThreads.closedAt);
const statusWhere: Record<ContactStatus, SQL | undefined> = {
  new: and(open, isNull(supportThreads.readAt)),
  read: and(open, isNotNull(supportThreads.readAt), isNull(supportThreads.handledAt)),
  handled: and(open, isNotNull(supportThreads.readAt), isNotNull(supportThreads.handledAt)),
  closed: isNotNull(supportThreads.closedAt),
};

/**
 * Fritekst under Henvendelser. Et tal (med eller uden #) er et sagsnummer;
 * ellers søges der i navn, mail, emne og beskedernes tekst.
 */
function searchWhere(q: string): SQL | undefined {
  const number = /^#?(\d{1,9})$/.exec(q)?.[1];
  if (number) return eq(supportThreads.number, Number(number));
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return or(
    ilike(supportThreads.customerName, pattern),
    ilike(supportThreads.customerEmail, pattern),
    ilike(supportThreads.subject, pattern),
    sql`exists (select 1 from ${supportMessages} where ${supportMessages.threadId} = ${supportThreads.id} and ${supportMessages.body} ilike ${pattern})`,
  );
}

const TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** 12 tegn a-z0-9 (REPLY_TOKEN_PATTERN). */
function newReplyToken(): string {
  return Array.from(randomBytes(12), (byte) => TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length]).join('');
}

const threadColumns = {
  thread: supportThreads,
  topic: contactRequests.topic,
  preview: sql<string>`coalesce((
    select left(m.body, 300) from ${supportMessages} m
    where m.thread_id = ${supportThreads.id}
    order by m.created_at desc limit 1
  ), '')`,
};

export interface NewThread {
  origin: SupportThreadOrigin;
  customerEmail: string;
  customerName?: string | null;
  userId?: string | null;
  contactRequestId?: string;
  feedbackId?: string;
  subject: string;
  locale?: Locale | null;
}

/**
 * Tråde med kunder: henvendelser fra "Skriv til os", vores svar på feedback og
 * mails sendt direkte til support@. Svar sendes via Brevo med trådens
 * reply-adresse, så kundens svar kommer ind i samme tråd (#58).
 */
@Injectable()
export class SupportThreadsService {
  private readonly parser = new EmailReplyParser();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly brevo: BrevoService,
    private readonly storage: SupportStorage,
  ) {}

  /** Et billede til et svar, der er ved at blive skrevet i admin (se saveAttachment). */
  async upload(id: string, upload: UploadedFile): Promise<SupportAttachment> {
    const [thread] = await this.db.select({ id: supportThreads.id }).from(supportThreads).where(eq(supportThreads.id, id));
    if (!thread) throw new NotFoundException();
    return saveAttachment(this.db, this.storage, thread.id, upload, StaffAttachmentMimeSchema.options);
  }

  async create(tx: Tx, input: NewThread): Promise<typeof supportThreads.$inferSelect> {
    const [thread] = await tx
      .insert(supportThreads)
      .values({ ...input, replyToken: newReplyToken() })
      .returning();
    return thread!;
  }

  // Henvendelser: kontaktformularen og nye mails til support@.
  async list(filter: AdminThreadFilter): Promise<AdminThreadList> {
    const where = and(
      notFeedback,
      filter.status ? statusWhere[filter.status] : undefined,
      filter.topic ? eq(contactRequests.topic, filter.topic) : undefined,
      filter.origin ? eq(supportThreads.origin, filter.origin) : undefined,
      filter.q ? searchWhere(filter.q) : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select(threadColumns)
        .from(supportThreads)
        .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
        .where(where)
        .orderBy(desc(supportThreads.lastMessageAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db
        .select({ count: count() })
        .from(supportThreads)
        .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
        .where(where),
    ]);
    return { items: rows.map(toThread), total: total?.count ?? 0 };
  }

  // Alle kundens tråde, også feedback, til kundens side i admin (#86).
  async forCustomer(userId: string): Promise<AdminThread[]> {
    const rows = await this.db
      .select(threadColumns)
      .from(supportThreads)
      .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
      .where(eq(supportThreads.userId, userId))
      .orderBy(desc(supportThreads.lastMessageAt));
    return rows.map(toThread);
  }

  async detail(id: string): Promise<AdminThreadDetail> {
    const [row] = await this.db
      .select(threadColumns)
      .from(supportThreads)
      .leftJoin(contactRequests, eq(contactRequests.id, supportThreads.contactRequestId))
      .where(eq(supportThreads.id, id));
    if (!row) throw new NotFoundException();
    return { ...toThread(row), messages: await this.messages(id) };
  }

  /**
   * Luk, genåbn eller markér som læst/ulæst. Det står i loggen, undtagen
   * "læst", som sker af sig selv, når sagen åbnes.
   */
  async update(id: string, staffId: string, input: UpdateAdminThread): Promise<AdminThreadDetail> {
    const [row] = await this.db
      .update(supportThreads)
      .set({
        // En lukket sag er også læst. Ulæst nulstiller kun read_at, ikke besvaret.
        ...(input.read || input.closed ? { readAt: sql`coalesce(${supportThreads.readAt}, now())` } : {}),
        ...(input.read === false ? { readAt: null } : {}),
        ...(input.closed !== undefined ? { closedAt: input.closed ? sql`now()` : null } : {}),
      })
      .where(eq(supportThreads.id, id))
      .returning({ id: supportThreads.id, userId: supportThreads.userId });
    if (!row) throw new NotFoundException();
    const logged: AdminAction[] = [
      ...(input.closed === true ? (['thread_closed'] as const) : []),
      ...(input.closed === false ? (['thread_reopened'] as const) : []),
      ...(input.read === false ? (['thread_marked_unread'] as const) : []),
    ];
    if (logged.length > 0) {
      await this.db.insert(adminActions).values(
        logged.map((action) => ({ staffId, customerId: row.userId, action, targetType: 'support_thread' as const, targetId: id })),
      );
    }
    return this.detail(id);
  }

  async newCount(): Promise<number> {
    const [row] = await this.db
      .select({ count: count() })
      .from(supportThreads)
      .where(and(notFeedback, statusWhere.new));
    return row?.count ?? 0;
  }

  async reply(id: string, staffId: string, input: SendSupportMessage): Promise<AdminThreadDetail> {
    const [thread] = await this.db.select().from(supportThreads).where(eq(supportThreads.id, id));
    if (!thread) throw new NotFoundException();
    const detail = await this.send(thread, staffId, input);
    await this.logReply(thread, staffId, 'thread_replied');
    return detail;
  }

  // Et svar står i loggen på sagen, også når mailen ikke kom afsted.
  private async logReply(
    thread: typeof supportThreads.$inferSelect,
    staffId: string,
    action: 'thread_replied' | 'feedback_replied',
  ): Promise<void> {
    await this.db.insert(adminActions).values({
      staffId,
      customerId: thread.userId,
      action,
      targetType: action === 'thread_replied' ? 'support_thread' : 'feedback',
      targetId: action === 'thread_replied' ? thread.id : thread.feedbackId!,
    });
  }

  async feedbackThread(feedbackId: string): Promise<AdminFeedbackThread> {
    const [thread] = await this.db
      .select({ id: supportThreads.id })
      .from(supportThreads)
      .where(eq(supportThreads.feedbackId, feedbackId));
    return { thread: thread ? await this.detail(thread.id) : null };
  }

  /**
   * Svar på en feedback. Første svar opretter tråden. Kun når brugeren har
   * sagt ja til at blive kontaktet; svaret går til login-mailen.
   */
  async replyToFeedback(feedbackId: string, staffId: string, input: SendSupportMessage): Promise<AdminThreadDetail> {
    const [existing] = await this.db.select().from(supportThreads).where(eq(supportThreads.feedbackId, feedbackId));
    if (existing) {
      const detail = await this.send(existing, staffId, input);
      await this.logReply(existing, staffId, 'feedback_replied');
      return detail;
    }

    const [row] = await this.db
      .select({
        userId: feedback.userId,
        mayContact: feedback.mayContact,
        locale: feedback.locale,
        name: profiles.name,
        // auth.users ligger uden for vores skema; api'en forbinder som postgres og må læse den.
        email: sql<string | null>`(select email from auth.users where id = ${feedback.userId})`,
      })
      .from(feedback)
      .leftJoin(profiles, eq(profiles.id, feedback.userId))
      .where(eq(feedback.id, feedbackId));
    if (!row) throw new NotFoundException();
    if (!row.mayContact || !row.email) throw new ForbiddenException();
    const thread = await this.create(this.db, {
      origin: 'feedback',
      customerEmail: row.email,
      customerName: row.name,
      userId: row.userId,
      feedbackId,
      subject: input.subject,
      locale: row.locale,
    });
    const detail = await this.send(thread, staffId, input);
    await this.logReply(thread, staffId, 'feedback_replied');
    return detail;
  }

  /**
   * Gemmer beskeden og sender den via Brevo. Rækken gemmes først, så teksten
   * ikke går tabt, hvis Brevo fejler; status viser så "failed" i admin.
   */
  private async send(
    thread: typeof supportThreads.$inferSelect,
    staffId: string,
    input: SendSupportMessage,
  ): Promise<AdminThreadDetail> {
    // Beskeden og dens billeder gemmes sammen, så et ukendt billede ikke
    // efterlader en besked, der aldrig sendes.
    const { saved, files } = await this.db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(supportMessages)
        .values({
          threadId: thread.id,
          direction: 'out',
          status: 'sending',
          fromEmail: SUPPORT_EMAIL,
          fromName: 'Storvify',
          subject: input.subject,
          body: input.body,
          sentBy: staffId,
        })
        .returning({ id: supportMessages.id });
      const files = await attachToMessage(tx, thread.id, saved!.id, input.attachmentIds ?? []);
      return { saved, files };
    });
    const attachments = await Promise.all(
      files.map(async (file) => ({ name: file.name, content: await this.storage.download(file.storagePath) })),
    );
    // Kan kunden se sagen i appen, beder mailen dem svare der. Linket gemmes
    // ikke i beskeden.
    const footer =
      thread.userId && thread.origin !== 'feedback'
        ? replyFooter(thread.locale ?? 'da', caseUrl(ENV.APP_URL, thread.number))
        : '';
    const messageId = await this.brevo.send({
      to: thread.customerEmail,
      subject: input.subject,
      body: input.body + footer,
      replyTo: SUPPORT_EMAIL,
      attachments,
    });
    await this.db
      .update(supportMessages)
      .set(messageId ? { status: 'sent', messageId } : { status: 'failed' })
      .where(eq(supportMessages.id, saved!.id));
    await this.db
      .update(supportThreads)
      .set({
        lastMessageAt: sql`now()`,
        // En ny besked åbner en lukket sag igen.
        closedAt: null,
        ...(messageId ? { readAt: sql`coalesce(${supportThreads.readAt}, now())`, handledAt: sql`now()` } : {}),
      })
      .where(eq(supportThreads.id, thread.id));
    return this.detail(thread.id);
  }

  async messages(threadId: string): Promise<SupportMessage[]> {
    const rows = await this.db
      .select({
        row: supportMessages,
        sentBy: sql<string | null>`coalesce(${profiles.name}, (select email from auth.users where id = ${supportMessages.sentBy}))`,
        feedbackId: feedback.id,
      })
      .from(supportMessages)
      .leftJoin(profiles, eq(profiles.id, supportMessages.sentBy))
      .leftJoin(feedback, eq(feedback.sourceMessageId, supportMessages.id))
      .where(eq(supportMessages.threadId, threadId))
      .orderBy(asc(supportMessages.createdAt));
    const attachments = rows.length
      ? await this.db
          .select()
          .from(supportAttachments)
          .where(inArray(supportAttachments.messageId, rows.map(({ row }) => row.id)))
          .orderBy(asc(supportAttachments.createdAt))
      : [];
    return rows.map(({ row, sentBy, feedbackId }) => {
      // Kun mails har citater. Beskeder fra "Skriv til os" vises, som de er.
      const text = row.direction === 'in' && row.messageId ? this.parser.parseReply(row.body).trim() || row.body : row.body;
      return {
        id: row.id,
        direction: row.direction,
        status: row.status,
        fromEmail: row.fromEmail,
        fromName: row.fromName,
        subject: row.subject,
        text,
        fullText: text.trim() === row.body.trim() ? null : row.body,
        sentBy: row.direction === 'out' ? sentBy : null,
        createdAt: row.createdAt.toISOString(),
        attachments: attachments
          .filter((a) => a.messageId === row.id)
          .map(({ id, name, mimeType, size }) => ({ id, name, mimeType, size })),
        feedbackId,
      };
    });
  }
}

function toThread({
  thread,
  topic,
  preview,
}: {
  thread: typeof supportThreads.$inferSelect;
  topic: (typeof contactRequests.$inferSelect)['topic'] | null;
  preview: string;
}): AdminThread {
  return {
    id: thread.id,
    number: thread.number,
    origin: thread.origin,
    subject: thread.subject,
    customerEmail: thread.customerEmail,
    customerName: thread.customerName,
    userId: thread.userId,
    topic,
    locale: thread.locale,
    preview,
    lastMessageAt: thread.lastMessageAt.toISOString(),
    createdAt: thread.createdAt.toISOString(),
    readAt: iso(thread.readAt),
    handledAt: iso(thread.handledAt),
    closedAt: iso(thread.closedAt),
  };
}
