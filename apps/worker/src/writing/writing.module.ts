import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { WritingProcessor } from './writing.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.writing })],
  providers: [WritingProcessor],
})
export class WritingModule {}
