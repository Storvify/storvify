import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AdminContactFilterSchema,
  AdminFeedbackFilterSchema,
  SendSupportReplySchema,
  UpdateAdminContactRequestSchema,
  type AdminContactFilter,
  type AdminContactRequest,
  type AdminContactRequestList,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type SendSupportReply,
  type SupportReply,
  type SupportUnread,
  type UpdateAdminContactRequest,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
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

  @Get('feedback/:id/replies')
  feedbackReplies(@Param('id', ParseUUIDPipe) id: string): Promise<SupportReply[]> {
    return this.support.replies('feedback', id);
  }

  @Post('feedback/:id/replies')
  replyToFeedback(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SendSupportReplySchema)) input: SendSupportReply,
  ): Promise<SupportReply> {
    return this.support.sendReply('feedback', id, staffId, input);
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

  @Get('contact-requests/:id/replies')
  contactReplies(@Param('id', ParseUUIDPipe) id: string): Promise<SupportReply[]> {
    return this.support.replies('contact', id);
  }

  @Post('contact-requests/:id/replies')
  replyToContactRequest(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SendSupportReplySchema)) input: SendSupportReply,
  ): Promise<SupportReply> {
    return this.support.sendReply('contact', id, staffId, input);
  }

  @Patch('contact-requests/:id')
  updateContactRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAdminContactRequestSchema)) input: UpdateAdminContactRequest,
  ): Promise<AdminContactRequest> {
    return this.support.updateContactRequest(id, input);
  }
}
