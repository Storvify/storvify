import { Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import type { BookChapters } from '@storvify/shared';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ChaptersService } from './chapters.service';

@Controller('books/:id/chapters')
@UseGuards(AuthGuard)
export class ChaptersController {
  constructor(private readonly chapters: ChaptersService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<BookChapters> {
    return this.chapters.get(userId, id);
  }

  @Post('approve')
  approve(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<BookChapters> {
    return this.chapters.approve(userId, id);
  }
}
