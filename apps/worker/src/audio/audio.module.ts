import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { AudioProcessor } from './audio.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.audio })],
  providers: [AudioProcessor],
})
export class AudioModule {}
