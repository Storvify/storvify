import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import {
  AdminFollowUpReportFilterSchema,
  ReviewFollowUpReportSchema,
  type AdminChapterReportList,
  type AdminFollowUpReportFilter,
  type ReviewFollowUpReport,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminChapterReportsService } from './admin-chapter-reports.service';

// Meldinger om bogens tekst. Kun staff.
@Controller('admin/chapter-reports')
@UseGuards(AuthGuard, StaffGuard)
export class AdminChapterReportsController {
  constructor(private readonly reports: AdminChapterReportsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(AdminFollowUpReportFilterSchema)) filter: AdminFollowUpReportFilter,
  ): Promise<AdminChapterReportList> {
    return this.reports.list(filter);
  }

  @Patch(':reportId')
  @HttpCode(204)
  review(
    @UserId() userId: string,
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body(new ZodValidationPipe(ReviewFollowUpReportSchema)) input: ReviewFollowUpReport,
  ): Promise<void> {
    return this.reports.review(reportId, userId, input.verdict);
  }
}
