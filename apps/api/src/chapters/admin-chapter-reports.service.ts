import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { adminActions, bookChapters, chapterReports, type Db } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  type AdminChapterReportList,
  type AdminFollowUpReportFilter,
  type FollowUpReportVerdict,
} from '@storvify/shared';
import { count, desc, eq, isNull } from 'drizzle-orm';
import { DB } from '../db/db.module';

/**
 * Meldinger om bogens tekst i admin. Kun det meldte afsnit vises, aldrig resten
 * af bogen eller hvem der meldte det (docs/RETENTION.md).
 */
@Injectable()
export class AdminChapterReportsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(filter: AdminFollowUpReportFilter): Promise<AdminChapterReportList> {
    const where =
      filter.verdict === 'new'
        ? isNull(chapterReports.verdict)
        : filter.verdict
          ? eq(chapterReports.verdict, filter.verdict)
          : undefined;
    const [rows, [total]] = await Promise.all([
      this.db
        .select({ report: chapterReports, promptVersion: bookChapters.promptVersion })
        .from(chapterReports)
        .innerJoin(bookChapters, eq(bookChapters.id, chapterReports.chapterId))
        .where(where)
        .orderBy(desc(chapterReports.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(chapterReports).where(where),
    ]);
    return {
      total: total!.count,
      items: rows.map(({ report, promptVersion }) => ({
        id: report.id,
        createdAt: report.createdAt.toISOString(),
        reason: report.reason,
        text: report.text,
        note: report.note,
        promptVersion,
        verdict: report.verdict,
      })),
    };
  }

  async review(reportId: string, userId: string, verdict: FollowUpReportVerdict): Promise<void> {
    const [row] = await this.db
      .update(chapterReports)
      .set({ verdict, reviewedAt: new Date(), reviewedBy: userId })
      .where(eq(chapterReports.id, reportId))
      .returning({ id: chapterReports.id });
    if (!row) throw new NotFoundException(`Report ${reportId} not found`);
    await this.db.insert(adminActions).values({
      staffId: userId,
      action: verdict === 'reasonable' ? 'report_reasonable' : 'report_not_reasonable',
      targetType: 'chapter_report',
      targetId: reportId,
    });
  }
}
