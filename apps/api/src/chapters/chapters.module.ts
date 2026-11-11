import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { ChaptersController } from './chapters.controller';
import { ChaptersService } from './chapters.service';

@Module({
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.chapterRequests })],
  controllers: [ChaptersController],
  providers: [ChaptersService],
})
export class ChaptersModule {}
