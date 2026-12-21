import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BookEventsPublisher } from '../book-events/book-events.publisher';
import { WritingProcessor } from './writing.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.writing })],
  providers: [WritingProcessor, BookEventsPublisher],
})
export class WritingModule {}
