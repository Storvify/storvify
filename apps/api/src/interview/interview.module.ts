import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { InterviewController } from './interview.controller';
import { InterviewService } from './interview.service';

@Module({
  imports: [
    BooksModule,
    BullModule.registerQueue({ name: QUEUES.transcription }, { name: QUEUES.followUps }),
  ],
  controllers: [InterviewController],
  providers: [InterviewService],
})
export class InterviewModule {}
