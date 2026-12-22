import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { StoreReportsProcessor } from './store-reports.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.storeReports })],
  providers: [StoreReportsProcessor],
})
export class StoreReportsModule {}
