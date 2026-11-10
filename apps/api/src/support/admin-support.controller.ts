import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AdminContactFilterSchema,
  AdminFeedbackFilterSchema,
  UpdateAdminContactRequestSchema,
  type AdminContactFilter,
  type AdminContactRequest,
  type AdminContactRequestList,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type SupportUnread,
  type UpdateAdminContactRequest,
} from '@storvify/shared';
import { AuthGuard, StaffGuard } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminSupportService } from './admin-support.service';

// Feedback og henvendelser i admin. Kun for os (StaffGuard).
@Controller('admin')
@UseGuards(AuthGuard, StaffGuard)
export class AdminSupportController {
  constructor(private readonly support: AdminSupportService) {}

  @Get('support/unread')
  unread(): Promise<SupportUnread> {
    return this.support.unread();
  }

  @Get('feedback')
  feedback(
    @Query(new ZodValidationPipe(AdminFeedbackFilterSchema)) filter: AdminFeedbackFilter,
  ): Promise<AdminFeedbackList> {
    return this.support.feedback(filter);
  }

  @Post('feedback/:id/read')
  @HttpCode(204)
  markFeedbackRead(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.support.markFeedbackRead(id);
  }

  @Get('contact-requests')
  contactRequests(
    @Query(new ZodValidationPipe(AdminContactFilterSchema)) filter: AdminContactFilter,
  ): Promise<AdminContactRequestList> {
    return this.support.contactRequests(filter);
  }

  @Get('contact-requests/:id')
  contactRequest(@Param('id', ParseUUIDPipe) id: string): Promise<AdminContactRequest> {
    return this.support.contactRequest(id);
  }

  @Patch('contact-requests/:id')
  updateContactRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAdminContactRequestSchema)) input: UpdateAdminContactRequest,
  ): Promise<AdminContactRequest> {
    return this.support.updateContactRequest(id, input);
  }
}
