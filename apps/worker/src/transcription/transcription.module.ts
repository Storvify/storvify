import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { BookEventsPublisher } from '../book-events/book-events.publisher';
import { TranscriptionProcessor } from './transcription.processor';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUES.transcription },
      { name: QUEUES.voiceSample },
      { name: QUEUES.followUps },
    ),
  ],
  providers: [TranscriptionProcessor, BookEventsPublisher],
})
export class TranscriptionModule {}
