import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BookAudioModule } from '../book-audio/book-audio.module';
import { BooksModule } from '../books/books.module';
import { ChaptersController } from './chapters.controller';
import { ChaptersService } from './chapters.service';

@Module({
  imports: [BooksModule, BookAudioModule, BullModule.registerQueue({ name: QUEUES.chapterRequests })],
  controllers: [ChaptersController],
  providers: [ChaptersService],
})
export class ChaptersModule {}
