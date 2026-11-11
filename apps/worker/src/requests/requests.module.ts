import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { ChapterRequestProcessor } from './chapter-request.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.chapterRequests })],
  providers: [ChapterRequestProcessor],
})
export class RequestsModule {}
