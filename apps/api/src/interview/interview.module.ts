import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BooksModule } from '../books/books.module';
import { AdminFollowUpsController } from './admin-follow-ups.controller';
import { AdminFollowUpsService } from './admin-follow-ups.service';
import { InterviewController } from './interview.controller';
import { InterviewService } from './interview.service';

@Module({
  imports: [
    BooksModule,
    BullModule.registerQueue({ name: QUEUES.transcription }, { name: QUEUES.followUps }),
  ],
  controllers: [InterviewController, AdminFollowUpsController],
  providers: [InterviewService, AdminFollowUpsService],
})
export class InterviewModule {}
