import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { TranscriptionProcessor } from './transcription.processor';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUES.transcription },
      { name: QUEUES.voiceSample },
      { name: QUEUES.followUps },
    ),
  ],
  providers: [TranscriptionProcessor],
})
export class TranscriptionModule {}
