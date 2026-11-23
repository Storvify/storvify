import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  books,
  adminActions,
  followUpReports,
  followUpThresholds,
  interviewMessages,
  interviewSessions,
  loadFollowUpThresholds,
  profiles,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { getPrompt, getTemplate } from '@storvify/prompts';
import {
  ADMIN_PAGE_SIZE,
  FOLLOW_UP_DEFAULTS,
  type AdminFollowUpGuardrails,
  type AdminFollowUpReportAnswers,
  type AdminFollowUpReportFilter,
  type AdminFollowUpReportList,
  type AdminFollowUpStats,
  type FollowUpReportVerdict,
  type FollowUpThresholdPreview,
  type FollowUpThresholds,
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
    await this.db.insert(adminActions).values({
      staffId: userId,
      action: verdict === 'reasonable' ? 'report_reasonable' : 'report_not_reasonable',
      targetType: 'follow_up_report',
      targetId: reportId,
    });
  }

  async stats(): Promise<AdminFollowUpStats> {
    // Hvilket tal et spørgsmål faldt på, tælles med de gældende grænser.
    const limits = await loadFollowUpThresholds(this.db);
    const filtered = eq(topicFollowUps.status, 'filtered');
    const rows = await this.db
      .select({
        promptVersion: topicFollowUps.promptVersion,
        // Et spørgsmål kan være meldt af flere, så der tælles forskellige spørgsmål.
        generated: countDistinct(topicFollowUps.id),
        filtered: countDistinct(sql`case when ${filtered} then ${topicFollowUps.id} end`),
        told: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.told} > ${limits.told} then ${topicFollowUps.id} end`,
        ),
        assumes: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.assumes} > ${limits.assumes} then ${topicFollowUps.id} end`,
        ),
        hard: countDistinct(
          sql`case when ${filtered} and ${topicFollowUps.hard} > ${limits.hard} then ${topicFollowUps.id} end`,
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

  /**
   * Reglerne i den aktive prompt (dansk, som de fleste bøger) og Jevs
   * grænser med hver ændring (#104). Reglerne ændres kun i koden.
   */
  async guardrails(): Promise<AdminFollowUpGuardrails> {
    const prompt = getPrompt('follow-up-questions', 'da');
    const history = await this.db
      .select({
        told: followUpThresholds.told,
        assumes: followUpThresholds.assumes,
        hard: followUpThresholds.hard,
        createdAt: followUpThresholds.createdAt,
        name: profiles.name,
        email: sql<string | null>`(select email from auth.users where id = ${followUpThresholds.changedBy})`,
      })
      .from(followUpThresholds)
      .leftJoin(profiles, eq(profiles.id, followUpThresholds.changedBy))
      .orderBy(desc(followUpThresholds.createdAt));
    const [current] = history;
    return {
      promptVersion: `${prompt.id}@${prompt.version}`,
      rules: prompt.system,
      thresholds: current
        ? { told: current.told, assumes: current.assumes, hard: current.hard }
        : FOLLOW_UP_DEFAULTS,
      defaults: FOLLOW_UP_DEFAULTS,
      history: history.map((row) => ({
        told: row.told,
        assumes: row.assumes,
        hard: row.hard,
        changedAt: row.createdAt.toISOString(),
        changedBy: row.name ?? row.email,
      })),
    };
  }

  /** Nye grænser gælder fra næste sæt spørgsmål. Rækken er også loggen. */
  async setThresholds(userId: string, input: FollowUpThresholds): Promise<void> {
    const [row] = await this.db
      .insert(followUpThresholds)
      .values({ ...input, changedBy: userId })
      .returning({ id: followUpThresholds.id });
    await this.db.insert(adminActions).values({
      staffId: userId,
      action: 'thresholds_changed',
      targetType: 'follow_up_thresholds',
      targetId: row!.id,
    });
  }

  /**
   * Hvad grænserne ville gøre, før de gemmes: blandt spørgsmål med Jevs tal
   * og blandt meldinger vurderet som rimelige, hvor mange der falder nu og
   * med de nye.
   */
  async preview(input: FollowUpThresholds): Promise<FollowUpThresholdPreview> {
    const now = await loadFollowUpThresholds(this.db);
    const fails = (limits: FollowUpThresholds) =>
      sql`(${topicFollowUps.told} > ${limits.told} or ${topicFollowUps.assumes} > ${limits.assumes} or ${topicFollowUps.hard} > ${limits.hard})`;
    const scored = isNotNull(topicFollowUps.told);
    const [all] = await this.db
      .select({
        scored: count(),
        filteredNow: count(sql`case when ${fails(now)} then 1 end`),
        filteredWith: count(sql`case when ${fails(input)} then 1 end`),
      })
      .from(topicFollowUps)
      .where(scored);
    const [reasonable] = await this.db
      .select({
        total: countDistinct(topicFollowUps.id),
        caughtNow: countDistinct(sql`case when ${fails(now)} then ${topicFollowUps.id} end`),
        caughtWith: countDistinct(sql`case when ${fails(input)} then ${topicFollowUps.id} end`),
      })
      .from(followUpReports)
      .innerJoin(topicFollowUps, eq(topicFollowUps.id, followUpReports.followUpId))
      .where(and(eq(followUpReports.verdict, 'reasonable'), scored));
    return {
      scored: all!.scored,
      filteredNow: all!.filteredNow,
      filteredWith: all!.filteredWith,
      reasonable: reasonable!.total,
      reasonableCaughtNow: reasonable!.caughtNow,
      reasonableCaughtWith: reasonable!.caughtWith,
    };
  }
}
