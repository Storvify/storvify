import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { BookAudio, ChapterTrack } from '@storvify/shared';
import { BookIdPipe } from '../books/book-id.pipe';
import { AuthGuard, UserId } from '../common/auth.guard';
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
}
