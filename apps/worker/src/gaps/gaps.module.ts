import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { GapsProcessor } from './gaps.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.gaps })],
  providers: [GapsProcessor],
})
export class GapsModule {}
