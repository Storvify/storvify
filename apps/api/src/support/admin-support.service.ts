import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { feedback, profiles, type Db } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  FeedbackTopicSchema,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type FeedbackStats,
  type SupportUnread,
} from '@storvify/shared';
import { arrayContains, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { SupportThreadsService } from './support-threads.service';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Feedback og ulæst-tælleren i admin. Henvendelser er tråde (SupportThreadsService).
// Kun for os (StaffGuard i controlleren).
@Injectable()
export class AdminSupportService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly threads: SupportThreadsService,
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

  async unread(): Promise<SupportUnread> {
    const [[fb], contact] = await Promise.all([
      this.db.select({ count: count() }).from(feedback).where(isNull(feedback.readAt)),
      this.threads.newCount(),
    ]);
    return { feedback: fb?.count ?? 0, contact };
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
