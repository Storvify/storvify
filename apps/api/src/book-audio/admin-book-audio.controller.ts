import { Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, StaffGuard, UserId } from '../common/auth.guard';
import { BookAudioService } from './book-audio.service';

// Oplæsningen i admin. Kun for os (StaffGuard); begge roller må.
@Controller('admin/books/:id/audio')
@UseGuards(AuthGuard, StaffGuard)
export class AdminBookAudioController {
  constructor(private readonly bookAudio: BookAudioService) {}

  @Post('retry')
  @HttpCode(204)
  retry(@UserId() staffId: string, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.bookAudio.retry(staffId, id);
  }
}
