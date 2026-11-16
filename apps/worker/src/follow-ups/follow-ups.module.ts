import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { FollowUpsProcessor } from './follow-ups.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.followUps })],
  providers: [FollowUpsProcessor],
})
export class FollowUpsModule {}
