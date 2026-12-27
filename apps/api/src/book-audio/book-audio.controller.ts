import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ResolveBlockedSchema, type BookAudio, type ChapterTrack, type ResolveBlocked } from '@storvify/shared';
import { BookIdPipe } from '../books/book-id.pipe';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BookAudioService } from './book-audio.service';

@Controller('books/:id/audio')
@UseGuards(AuthGuard)
export class BookAudioController {
  constructor(private readonly bookAudio: BookAudioService) {}

  @Get()
  get(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookAudio> {
    return this.bookAudio.get(userId, id);
  }

  @Get(':chapterId')
  track(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
  ): Promise<ChapterTrack> {
    return this.bookAudio.track(userId, id, chapterId);
  }

  @Post(':chapterId/blocked')
  @HttpCode(200)
  resolveBlocked(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body(new ZodValidationPipe(ResolveBlockedSchema)) input: ResolveBlocked,
  ): Promise<BookAudio> {
    return this.bookAudio.resolveBlocked(userId, id, chapterId, input);
  }
}
