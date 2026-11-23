import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { adminActions, feedback, profiles, supportMessages, supportThreads, type Db } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  FeedbackTopicSchema,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type CreateFeedbackFromMessage,
  type FeedbackStats,
  type SupportUnread,
} from '@storvify/shared';
import { and, arrayContains, count, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { SupportThreadsService } from './support-threads.service';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Arkiveret feedback tæller ikke med i listen, tallene, emnerne eller ulæste.
const notArchived = isNull(feedback.archivedAt);

// Feedback og ulæst-tælleren i admin. Henvendelser er tråde (SupportThreadsService).
// Kun for os (StaffGuard i controlleren).
@Injectable()
export class AdminSupportService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly threads: SupportThreadsService,
  ) {}

  async feedback(filter: AdminFeedbackFilter): Promise<AdminFeedbackList> {
    const where = and(
      filter.archived ? isNotNull(feedback.archivedAt) : notArchived,
      filter.topic ? arrayContains(feedback.topics, [filter.topic]) : undefined,
    );
    const [rows, [total], stats] = await Promise.all([
      this.db
        .select({
          row: feedback,
          name: profiles.name,
          // auth.users ligger uden for vores skema; api'en forbinder som postgres og må læse den.
          email: sql<string | null>`(select email from auth.users where id = ${feedback.userId})`,
          threadId: supportMessages.threadId,
          threadNumber: supportThreads.number,
        })
        .from(feedback)
        .leftJoin(profiles, eq(profiles.id, feedback.userId))
        .leftJoin(supportMessages, eq(supportMessages.id, feedback.sourceMessageId))
        .leftJoin(supportThreads, eq(supportThreads.id, supportMessages.threadId))
        .where(where)
        .orderBy(desc(feedback.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(feedback).where(where),
      this.feedbackStats(),
    ]);
    return {
      items: rows.map(({ row, name, email, threadId, threadNumber }) => ({
        id: row.id,
        topics: row.topics,
        message: row.message,
        mayContact: row.mayContact,
        locale: row.locale,
        createdAt: row.createdAt.toISOString(),
        readAt: iso(row.readAt),
        user: row.userId ? { id: row.userId, name, email } : null,
        source: threadId && threadNumber !== null ? { threadId, threadNumber } : null,
        archivedAt: iso(row.archivedAt),
      })),
      total: total?.count ?? 0,
      stats,
    };
  }

  /**
   * Feedback ud fra en kundes besked i en sag. Hører til sagens bruger, hvis
   * der er en, og tæller som læst, fordi en af os lige har skrevet den. Vi
   * svarer i sagen, så den må ikke kontaktes som feedback.
   */
  async createFromMessage(messageId: string, staffId: string, input: CreateFeedbackFromMessage): Promise<{ id: string }> {
    const [source] = await this.db
      .select({ direction: supportMessages.direction, userId: supportThreads.userId, locale: supportThreads.locale })
      .from(supportMessages)
      .innerJoin(supportThreads, eq(supportThreads.id, supportMessages.threadId))
      .where(eq(supportMessages.id, messageId));
    if (!source) throw new NotFoundException();
    if (source.direction !== 'in') throw new BadRequestException('Kun kundens beskeder kan blive til feedback');
    const [row] = await this.db
      .insert(feedback)
      .values({
        userId: source.userId,
        topics: input.topics,
        message: input.message,
        mayContact: false,
        locale: source.locale ?? 'da',
        readAt: sql`now()`,
        sourceMessageId: messageId,
        createdBy: staffId,
      })
      .onConflictDoNothing({ target: feedback.sourceMessageId })
      .returning({ id: feedback.id });
    if (!row) throw new ConflictException('Beskeden er allerede blevet til feedback');
    await this.db.insert(adminActions).values({
      staffId,
      customerId: source.userId,
      action: 'feedback_created',
      targetType: 'feedback',
      targetId: row.id,
    });
    return row;
  }

  /** Arkivér en feedback, eller hent den frem igen. Begge dele står i loggen. */
  async archiveFeedback(id: string, staffId: string, archived: boolean): Promise<void> {
    const [row] = await this.db
      .update(feedback)
      .set({ archivedAt: archived ? sql`coalesce(${feedback.archivedAt}, now())` : null })
      .where(eq(feedback.id, id))
      .returning({ userId: feedback.userId });
    if (!row) throw new NotFoundException();
    await this.db.insert(adminActions).values({
      staffId,
      customerId: row.userId,
      action: archived ? 'feedback_archived' : 'feedback_restored',
      targetType: 'feedback',
      targetId: id,
    });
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
      this.db.select({ count: count() }).from(feedback).where(and(isNull(feedback.readAt), notArchived)),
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
        .from(feedback)
        .where(notArchived),
      this.db
        .select({ topic: sql<string>`t`, count: sql<number>`count(*)::int` })
        .from(sql`${feedback}, unnest(${feedback.topics}) as t`)
        .where(notArchived)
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
