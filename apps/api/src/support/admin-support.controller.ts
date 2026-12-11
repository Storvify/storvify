import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AdminFeedbackFilterSchema,
  AdminThreadFilterSchema,
  ArchiveFeedbackSchema,
  CreateFeedbackFromMessageSchema,
  SendSupportMessageSchema,
  UpdateAdminThreadSchema,
  type AdminFeedbackFilter,
  type AdminFeedbackList,
  type AdminFeedbackThread,
  type AdminThreadDetail,
  type AdminThreadFilter,
  type AdminThreadList,
  type ArchiveFeedback,
  type AttachmentUrl,
  type CreateFeedbackFromMessage,
  type CreatedFeedback,
  type SendSupportMessage,
  type SupportAttachment,
  type SupportUnread,
  type UpdateAdminThread,
} from '@storvify/shared';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminSupportService } from './admin-support.service';
import { uploadedFile } from './attachments';
import { CasesService } from './cases.service';
import { SupportThreadsService } from './support-threads.service';

// Feedback og tråde med kunder i admin. Kun for os (StaffGuard).
@Controller('admin')
@UseGuards(AuthGuard, StaffGuard)
export class AdminSupportController {
  constructor(
    private readonly support: AdminSupportService,
    private readonly threads: SupportThreadsService,
    private readonly cases: CasesService,
  ) {}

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

  // Feedback ud fra en kundes besked i en sag.
  @Post('support/messages/:id/feedback')
  feedbackFromMessage(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CreateFeedbackFromMessageSchema)) input: CreateFeedbackFromMessage,
  ): Promise<CreatedFeedback> {
    return this.support.createFromMessage(id, staffId, input);
  }

  @Post('feedback/:id/archive')
  @HttpCode(204)
  archiveFeedback(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ArchiveFeedbackSchema)) input: ArchiveFeedback,
  ): Promise<void> {
    return this.support.archiveFeedback(id, staffId, input.archived);
  }

  @Post('feedback/:id/read')
  @HttpCode(204)
  markFeedbackRead(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.support.markFeedbackRead(id);
  }

  @Get('feedback/:id/thread')
  feedbackThread(@Param('id', ParseUUIDPipe) id: string): Promise<AdminFeedbackThread> {
    return this.threads.feedbackThread(id);
  }

  @Post('feedback/:id/thread/messages')
  replyToFeedback(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SendSupportMessageSchema)) input: SendSupportMessage,
  ): Promise<AdminThreadDetail> {
    return this.threads.replyToFeedback(id, staffId, input);
  }

  // Et billede til et svar i tråden. Filen er selve body'en, som i appen.
  @Post('threads/:id/attachments')
  upload(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('content-type') contentType: string | undefined,
    @Headers('x-file-name') fileName: string | undefined,
    @Body() file: unknown,
  ): Promise<SupportAttachment> {
    return this.threads.upload(id, uploadedFile(contentType, fileName, file));
  }

  @Get('support/attachments/:id')
  attachmentUrl(@Param('id', ParseUUIDPipe) id: string): Promise<AttachmentUrl> {
    return this.cases.staffAttachmentUrl(id);
  }

  @Get('threads')
  threadList(@Query(new ZodValidationPipe(AdminThreadFilterSchema)) filter: AdminThreadFilter): Promise<AdminThreadList> {
    return this.threads.list(filter);
  }

  @Get('threads/:id')
  thread(@Param('id', ParseUUIDPipe) id: string): Promise<AdminThreadDetail> {
    return this.threads.detail(id);
  }

  @Patch('threads/:id')
  updateThread(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAdminThreadSchema)) input: UpdateAdminThread,
  ): Promise<AdminThreadDetail> {
    return this.threads.update(id, staffId, input);
  }

  @Post('threads/:id/messages')
  reply(
    @UserId() staffId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SendSupportMessageSchema)) input: SendSupportMessage,
  ): Promise<AdminThreadDetail> {
    return this.threads.reply(id, staffId, input);
  }
}
