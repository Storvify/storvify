import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  books,
  followUpReports,
  interviewMessages,
  interviewSessions,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { getTemplate } from '@storvify/prompts';
import {
  ADMIN_PAGE_SIZE,
  FOLLOW_UP_ASSUMES,
  FOLLOW_UP_HARD,
  FOLLOW_UP_TOLD,
  type AdminFollowUpReportAnswers,
  type AdminFollowUpReportFilter,
  type AdminFollowUpReportList,
  type AdminFollowUpStats,
  type FollowUpReportVerdict,
} from '@storvify/shared';
import { and, asc, count, countDistinct, desc, eq, isNotNull, isNull, lte, ne, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

/**
 * Moderering af AI'ens opfølgende spørgsmål i admin (M9, #103): de spørgsmål,
 * fortællerne har meldt ("Passer ikke?"), og et overblik pr. promptversion.
 * Fortællerens svar vises kun, når en melding åbnes (answers), aldrig i
 * listen (docs/RETENTION.md).
 */
@Injectable()
export class AdminFollowUpsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async reports(filter: AdminFollowUpReportFilter): Promise<AdminFollowUpReportList> {
    const where =
      filter.verdict === 'new'
        ? isNull(followUpReports.verdict)
        : filter.verdict
          ? eq(followUpReports.verdict, filter.verdict)
          : undefined;
    const [rows, [total]] = await Promise.all([
      this.db
        .select({ report: followUpReports, question: topicFollowUps, book: books })
        .from(followUpReports)
        .innerJoin(topicFollowUps, eq(topicFollowUps.id, followUpReports.followUpId))
        .innerJoin(books, eq(books.id, followUpReports.bookId))
        .where(where)
        .orderBy(desc(followUpReports.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(followUpReports).where(where),
    ]);
    return {
      total: total!.count,
      items: rows.map(({ report, question, book }) => ({
        id: report.id,
        createdAt: report.createdAt.toISOString(),
        reason: report.reason,
        note: report.note,
        verdict: report.verdict,
        reviewedAt: report.reviewedAt?.toISOString() ?? null,
        topic:
          getTemplate(book.template, book.templateVersion).chapters.find(
            (chapter) => chapter.key === question.topicKey,
          )?.title[book.language] ?? question.topicKey,
        question: {
          id: question.id,
          kind: question.kind,
          text: question.text,
          promptVersion: question.promptVersion,
          told: question.told,
          assumes: question.assumes,
          hard: question.hard,
        },
      })),
    };
  }

  /** Svarene under emnet, som spørgsmålet blev lavet ud fra: dem fra før det. */
  async answers(reportId: string): Promise<AdminFollowUpReportAnswers> {
    const [row] = await this.db
      .select({
        bookId: topicFollowUps.bookId,
        topicKey: topicFollowUps.topicKey,
        createdAt: topicFollowUps.createdAt,
      })
      .from(followUpReports)
      .innerJoin(topicFollowUps, eq(topicFollowUps.id, followUpReports.followUpId))
      .where(eq(followUpReports.id, reportId));
    if (!row) throw new NotFoundException(`Report ${reportId} not found`);
    const answers = await this.db
      .select({ content: interviewMessages.content })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(
        and(
          eq(interviewSessions.bookId, row.bookId),
          eq(interviewMessages.topicKey, row.topicKey),
          lte(interviewMessages.createdAt, row.createdAt),
          isNotNull(interviewMessages.content),
          ne(sql`btrim(${interviewMessages.content})`, ''),
        ),
      )
      .orderBy(asc(interviewMessages.createdAt));
    return { answers: answers.map((answer) => answer.content!) };
  }

  async review(reportId: string, userId: string, verdict: FollowUpReportVerdict): Promise<void> {
    const [row] = await this.db
      .update(followUpReports)
      .set({ verdict, reviewedAt: new Date(), reviewedBy: userId })
      .where(eq(followUpReports.id, reportId))
      .returning({ id: followUpReports.id });
    if (!row) throw new NotFoundException(`Report ${reportId} not found`);
  }

  async stats(): Promise<AdminFollowUpStats> {
    const filtered = eq(topicFollowUps.status, 'filtered');
    const rows = await this.db
      .select({
        promptVersion: topicFollowUps.promptVersion,
        // Et spørgsmål kan være meldt af flere, så der tælles forskellige spørgsmål.
        generated: countDistinct(topicFollowUps.id),
        filtered: countDistinct(sql`case when ${filtered} then ${topicFollowUps.id} end`),
        told: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.told} > ${FOLLOW_UP_TOLD} then ${topicFollowUps.id} end`,
        ),
        assumes: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.assumes} > ${FOLLOW_UP_ASSUMES} then ${topicFollowUps.id} end`,
        ),
        hard: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.hard} > ${FOLLOW_UP_HARD} then ${topicFollowUps.id} end`,
        ),
        reported: countDistinct(followUpReports.followUpId),
      })
      .from(topicFollowUps)
      .leftJoin(followUpReports, eq(followUpReports.followUpId, topicFollowUps.id))
      .where(isNotNull(topicFollowUps.promptVersion))
      .groupBy(topicFollowUps.promptVersion)
      .orderBy(desc(topicFollowUps.promptVersion));
    return {
      versions: rows.map((row) => ({
        promptVersion: row.promptVersion!,
        generated: row.generated,
        filtered: row.filtered,
        filteredBy: { told: row.told, assumes: row.assumes, hard: row.hard },
        reported: row.reported,
      })),
    };
  }
}
