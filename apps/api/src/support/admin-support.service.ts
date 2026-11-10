import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, supportReplies, type Db } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  FeedbackTopicSchema,
  type AdminContactFilter,
  type AdminContactRequest,
  type AdminContactRequestList,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type ContactStatus,
  type FeedbackStats,
  type SendSupportReply,
  type SupportReply,
  type SupportReplyTarget,
  type SupportUnread,
  type UpdateAdminContactRequest,
} from '@storvify/shared';
import { and, arrayContains, asc, count, desc, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { BrevoService } from './brevo.service';

const iso = (date: Date | null) => date?.toISOString() ?? null;

const replyColumn = { contact: supportReplies.contactRequestId, feedback: supportReplies.feedbackId };

// Status udledes af tidsstemplerne: besvaret vinder over læst.
const contactStatusWhere: Record<ContactStatus, SQL | undefined> = {
  new: and(isNull(contactRequests.readAt), isNull(contactRequests.handledAt)),
  read: and(isNotNull(contactRequests.readAt), isNull(contactRequests.handledAt)),
  handled: isNotNull(contactRequests.handledAt),
};

// Feedback og henvendelser i admin. Kun for os (StaffGuard i controlleren).
@Injectable()
export class AdminSupportService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly brevo: BrevoService,
  ) {}

  async feedback(filter: AdminFeedbackFilter): Promise<AdminFeedbackList> {
    const where = filter.topic ? arrayContains(feedback.topics, [filter.topic]) : undefined;
    const [rows, [total], stats] = await Promise.all([
      this.db
        .select({
          row: feedback,
          name: profiles.name,
          // auth.users ligger uden for vores skema; api'en forbinder som postgres og må læse den.
          email: sql<string | null>`(select email from auth.users where id = ${feedback.userId})`,
        })
        .from(feedback)
        .leftJoin(profiles, eq(profiles.id, feedback.userId))
        .where(where)
        .orderBy(desc(feedback.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(feedback).where(where),
      this.feedbackStats(),
    ]);
    return {
      items: rows.map(({ row, name, email }) => ({
        id: row.id,
        topics: row.topics,
        message: row.message,
        mayContact: row.mayContact,
        locale: row.locale,
        createdAt: row.createdAt.toISOString(),
        readAt: iso(row.readAt),
        user: { id: row.userId, name, email },
      })),
      total: total?.count ?? 0,
      stats,
    };
  }

  async markFeedbackRead(id: string): Promise<void> {
    const [row] = await this.db
      .update(feedback)
      .set({ readAt: sql`coalesce(${feedback.readAt}, now())` })
      .where(eq(feedback.id, id))
      .returning({ id: feedback.id });
    if (!row) throw new NotFoundException();
  }

  async contactRequests(filter: AdminContactFilter): Promise<AdminContactRequestList> {
    const where = and(
      filter.status ? contactStatusWhere[filter.status] : undefined,
      filter.topic ? eq(contactRequests.topic, filter.topic) : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select()
        .from(contactRequests)
        .where(where)
        .orderBy(desc(contactRequests.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(contactRequests).where(where),
    ]);
    return { items: rows.map(toContactRequest), total: total?.count ?? 0 };
  }

  async contactRequest(id: string): Promise<AdminContactRequest> {
    const [row] = await this.db.select().from(contactRequests).where(eq(contactRequests.id, id));
    if (!row) throw new NotFoundException();
    return toContactRequest(row);
  }

  async updateContactRequest(id: string, input: UpdateAdminContactRequest): Promise<AdminContactRequest> {
    const [row] = await this.db
      .update(contactRequests)
      .set({
        // Er den besvaret, er den også læst.
        ...(input.read || input.handled ? { readAt: sql`coalesce(${contactRequests.readAt}, now())` } : {}),
        ...(input.handled !== undefined ? { handledAt: input.handled ? sql`now()` : null } : {}),
      })
      .where(eq(contactRequests.id, id))
      .returning();
    if (!row) throw new NotFoundException();
    return toContactRequest(row);
  }

  /** Svarene på en henvendelse eller feedback, ældste først. */
  async replies(target: SupportReplyTarget, id: string): Promise<SupportReply[]> {
    const rows = await this.db
      .select({
        row: supportReplies,
        // auth.users ligger uden for vores skema; api'en forbinder som postgres og må læse den.
        sentBy: sql<string | null>`coalesce(${profiles.name}, (select email from auth.users where id = ${supportReplies.sentBy}))`,
      })
      .from(supportReplies)
      .leftJoin(profiles, eq(profiles.id, supportReplies.sentBy))
      .where(eq(replyColumn[target], id))
      .orderBy(asc(supportReplies.createdAt));
    return rows.map(({ row, sentBy }) => toReply(row, sentBy));
  }

  /**
   * Gemmer svaret og sender det via Brevo. Rækken gemmes først, så teksten
   * ikke går tabt, hvis Brevo fejler; status viser så "failed" i admin.
   * Feedback kan kun besvares, hvis brugeren har sagt ja til kontakt.
   */
  async sendReply(target: SupportReplyTarget, id: string, staffId: string, input: SendSupportReply): Promise<SupportReply> {
    const recipient = await this.recipient(target, id);
    const [saved] = await this.db
      .insert(supportReplies)
      .values({
        userId: recipient.userId,
        contactRequestId: target === 'contact' ? id : null,
        feedbackId: target === 'feedback' ? id : null,
        toEmail: recipient.email,
        subject: input.subject,
        body: input.body,
        sentBy: staffId,
        status: 'sending',
      })
      .returning({ id: supportReplies.id });
    const messageId = await this.brevo.send({ to: recipient.email, subject: input.subject, body: input.body });
    await this.db
      .update(supportReplies)
      .set(messageId ? { status: 'sent', providerMessageId: messageId } : { status: 'failed' })
      .where(eq(supportReplies.id, saved!.id));
    if (messageId && target === 'contact') {
      await this.db
        .update(contactRequests)
        .set({ readAt: sql`coalesce(${contactRequests.readAt}, now())`, handledAt: sql`now()` })
        .where(eq(contactRequests.id, id));
    }
    return (await this.replies(target, id)).find((reply) => reply.id === saved!.id)!;
  }

  // Henvendelser svares på den mail, brugeren skrev; feedback på login-mailen.
  private async recipient(target: SupportReplyTarget, id: string): Promise<{ userId: string; email: string }> {
    if (target === 'contact') {
      const [row] = await this.db
        .select({ userId: contactRequests.userId, email: contactRequests.email })
        .from(contactRequests)
        .where(eq(contactRequests.id, id));
      if (!row) throw new NotFoundException();
      return row;
    }
    const [row] = await this.db
      .select({
        userId: feedback.userId,
        mayContact: feedback.mayContact,
        email: sql<string | null>`(select email from auth.users where id = ${feedback.userId})`,
      })
      .from(feedback)
      .where(eq(feedback.id, id));
    if (!row) throw new NotFoundException();
    if (!row.mayContact || !row.email) throw new ForbiddenException();
    return { userId: row.userId, email: row.email };
  }

  async unread(): Promise<SupportUnread> {
    const [[fb], [contact]] = await Promise.all([
      this.db.select({ count: count() }).from(feedback).where(isNull(feedback.readAt)),
      this.db.select({ count: count() }).from(contactRequests).where(contactStatusWhere.new),
    ]);
    return { feedback: fb?.count ?? 0, contact: contact?.count ?? 0 };
  }

  private async feedbackStats(): Promise<FeedbackStats> {
    const [[totals], topicRows] = await Promise.all([
      this.db
        .select({
          total: count(),
          unread: sql<number>`count(*) filter (where ${feedback.readAt} is null)::int`,
          mayContact: sql<number>`count(*) filter (where ${feedback.mayContact})::int`,
        })
        .from(feedback),
      this.db
        .select({ topic: sql<string>`t`, count: sql<number>`count(*)::int` })
        .from(sql`${feedback}, unnest(${feedback.topics}) as t`)
        .groupBy(sql`t`)
        .orderBy(desc(sql`count(*)`)),
    ]);
    return {
      total: totals?.total ?? 0,
      unread: totals?.unread ?? 0,
      mayContact: totals?.mayContact ?? 0,
      topics: topicRows.flatMap(({ topic, count }) => {
        const parsed = FeedbackTopicSchema.safeParse(topic);
        return parsed.success ? [{ topic: parsed.data, count }] : [];
      }),
    };
  }
}

function toContactRequest(row: typeof contactRequests.$inferSelect): AdminContactRequest {
  return {
    id: row.id,
    number: row.number,
    userId: row.userId,
    name: row.name,
    email: row.email,
    topic: row.topic,
    message: row.message,
    locale: row.locale,
    createdAt: row.createdAt.toISOString(),
    readAt: iso(row.readAt),
    handledAt: iso(row.handledAt),
  };
}

function toReply(row: typeof supportReplies.$inferSelect, sentBy: string | null): SupportReply {
  return {
    id: row.id,
    toEmail: row.toEmail,
    subject: row.subject,
    body: row.body,
    status: row.status,
    sentBy,
    createdAt: row.createdAt.toISOString(),
  };
}
