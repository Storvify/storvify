import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SocialMetricsProcessor } from './social-metrics.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.socialMetrics })],
  providers: [SocialMetricsProcessor],
})
export class SocialMetricsModule {}
