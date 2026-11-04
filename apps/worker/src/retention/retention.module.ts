import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { RetentionProcessor } from './retention.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.retention })],
  providers: [RetentionProcessor],
})
export class RetentionModule {}
