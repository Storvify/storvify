import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  AdminFollowUpReportFilterSchema,
  FollowUpThresholdsSchema,
  ReviewFollowUpReportSchema,
  type AdminFollowUpGuardrails,
  type AdminFollowUpReportAnswers,
  type AdminFollowUpReportFilter,
  type AdminFollowUpReportList,
  type AdminFollowUpStats,
  type FollowUpThresholdPreview,
  type FollowUpThresholds,
  type ReviewFollowUpReport,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminFollowUpsService } from './admin-follow-ups.service';

// Admins moderering af AI'ens opfølgende spørgsmål (M9, #103). Kun staff.
@Controller('admin/follow-ups')
@UseGuards(AuthGuard, StaffGuard)
export class AdminFollowUpsController {
  constructor(private readonly followUps: AdminFollowUpsService) {}

  @Get('reports')
  reports(
    @Query(new ZodValidationPipe(AdminFollowUpReportFilterSchema)) filter: AdminFollowUpReportFilter,
  ): Promise<AdminFollowUpReportList> {
    return this.followUps.reports(filter);
  }

  // Fortællerens svar, hentet først når en melding åbnes.
  @Get('reports/:reportId/answers')
  answers(@Param('reportId', ParseUUIDPipe) reportId: string): Promise<AdminFollowUpReportAnswers> {
    return this.followUps.answers(reportId);
  }

  @Patch('reports/:reportId')
  @HttpCode(204)
  review(
    @UserId() userId: string,
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body(new ZodValidationPipe(ReviewFollowUpReportSchema)) input: ReviewFollowUpReport,
  ): Promise<void> {
    return this.followUps.review(reportId, userId, input.verdict);
  }

  @Get('stats')
  stats(): Promise<AdminFollowUpStats> {
    return this.followUps.stats();
  }

  // Guardrails (#104): promptens regler kan ses, Jevs grænser kan rettes.
  @Get('guardrails')
  guardrails(): Promise<AdminFollowUpGuardrails> {
    return this.followUps.guardrails();
  }

  @Put('thresholds')
  @HttpCode(204)
  setThresholds(
    @UserId() userId: string,
    @Body(new ZodValidationPipe(FollowUpThresholdsSchema)) input: FollowUpThresholds,
  ): Promise<void> {
    return this.followUps.setThresholds(userId, input);
  }

  // Hvad nye grænser ville gøre. POST, fordi det er tre tal i en body, ikke en ændring.
  @Post('thresholds/preview')
  @HttpCode(200)
  preview(
    @Body(new ZodValidationPipe(FollowUpThresholdsSchema)) input: FollowUpThresholds,
  ): Promise<FollowUpThresholdPreview> {
    return this.followUps.preview(input);
  }
}
