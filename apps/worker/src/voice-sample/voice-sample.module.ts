import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { VoiceSampleProcessor } from './voice-sample.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.voiceSample })],
  providers: [VoiceSampleProcessor],
})
export class VoiceSampleModule {}
