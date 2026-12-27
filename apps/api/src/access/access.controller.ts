import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import {
  ChooseHeirSchema,
  InviteByEmailSchema,
  InviteTokenSchema,
  type AcceptInviteResult,
  type BookAccess,
  type ChooseHeir,
  type InviteByEmail,
  type InvitePreview,
} from '@storvify/shared';
import { BookIdPipe } from '../books/book-id.pipe';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AccessService } from './access.service';

// Familie og køber: skaberens oversigt og invitationer, og den inviteredes ja.
@Controller()
@UseGuards(AuthGuard)
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Get('books/:id/access')
  overview(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookAccess> {
    return this.access.overview(userId, id);
  }

  @Post('books/:id/invites')
  inviteByEmail(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(InviteByEmailSchema)) input: InviteByEmail,
  ): Promise<BookAccess> {
    return this.access.inviteByEmail(userId, id, input);
  }

  @Post('books/:id/invites/link')
  createLink(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookAccess> {
    return this.access.createLink(userId, id);
  }

  @Delete('books/:id/invites/:inviteId')
  revoke(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ): Promise<BookAccess> {
    return this.access.revoke(userId, id, inviteId);
  }

  @Delete('books/:id/access/:userId')
  remove(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('userId', ParseUUIDPipe) personId: string,
  ): Promise<BookAccess> {
    return this.access.remove(userId, id, personId);
  }

  @Put('books/:id/heir')
  setHeir(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Body(new ZodValidationPipe(ChooseHeirSchema)) choice: ChooseHeir,
  ): Promise<BookAccess> {
    return this.access.setHeir(userId, id, choice);
  }

  @Get('invites/:token')
  preview(
    @UserId() userId: string,
    @Param('token', new ZodValidationPipe(InviteTokenSchema)) token: string,
  ): Promise<InvitePreview> {
    return this.access.preview(userId, token);
  }

  @Post('invites/:token/accept')
  accept(
    @UserId() userId: string,
    @Param('token', new ZodValidationPipe(InviteTokenSchema)) token: string,
  ): Promise<AcceptInviteResult> {
    return this.access.accept(userId, token);
  }
}
