import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { DeviceSession } from '@storvify/shared';
import { AuthGuard, SessionId, UserId } from '../common/auth.guard';
import { SessionsService } from './sessions.service';

/** Enheder, brugeren er logget ind på, under Indstillinger. */
@Controller('me/sessions')
@UseGuards(AuthGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get()
  list(@UserId() userId: string, @SessionId() sessionId: string): Promise<DeviceSession[]> {
    return this.sessions.list(userId, sessionId);
  }

  @Delete()
  @HttpCode(204)
  signOutOthers(@UserId() userId: string, @SessionId() sessionId: string): Promise<void> {
    return this.sessions.signOutOthers(userId, sessionId);
  }

  @Delete(':id')
  @HttpCode(204)
  signOut(
    @UserId() userId: string,
    @SessionId() sessionId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.sessions.signOut(userId, sessionId, id);
  }
}
