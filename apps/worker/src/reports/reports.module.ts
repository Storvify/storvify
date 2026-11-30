import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { ReportsProcessor } from './reports.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.reports })],
  providers: [ReportsProcessor],
})
export class ReportsModule {}
