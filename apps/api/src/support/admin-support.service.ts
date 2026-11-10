import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, type Db } from '@storvify/db';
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
  type SupportUnread,
  type UpdateAdminContactRequest,
} from '@storvify/shared';
import { and, arrayContains, count, desc, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import { DB } from '../db/db.module';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Status udledes af tidsstemplerne: besvaret vinder over læst.
const contactStatusWhere: Record<ContactStatus, SQL | undefined> = {
  new: and(isNull(contactRequests.readAt), isNull(contactRequests.handledAt)),
  read: and(isNotNull(contactRequests.readAt), isNull(contactRequests.handledAt)),
  handled: isNotNull(contactRequests.handledAt),
};

// Feedback og henvendelser i admin. Kun for os (StaffGuard i controlleren).
@Injectable()
export class AdminSupportService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async feedback(filter: AdminFeedbackFilter): Promise<AdminFeedbackList> {
    const where = and(
      filter.rating ? eq(feedback.rating, filter.rating) : undefined,
      filter.topic ? arrayContains(feedback.topics, [filter.topic]) : undefined,
    );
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
        rating: row.rating,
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
          average: sql<string | null>`avg(${feedback.rating})`,
          ratings: sql<number[]>`array[${sql.join(
            [1, 2, 3, 4, 5].map((r) => sql`count(*) filter (where ${feedback.rating} = ${r})::int`),
            sql`, `,
          )}]`,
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
      average: totals?.average == null ? null : Number(totals.average),
      ratings: totals?.ratings ?? [0, 0, 0, 0, 0],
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
