import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { BookAudioController } from './book-audio.controller';
import { BookAudioService } from './book-audio.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.audio })],
  controllers: [BookAudioController],
  providers: [BookAudioService],
  exports: [BookAudioService],
})
export class BookAudioModule {}
