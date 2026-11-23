import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { OrdersProcessor } from './orders.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.orders })],
  providers: [OrdersProcessor],
})
export class OrdersModule {}
