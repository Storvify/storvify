import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { FactsProcessor } from './facts.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.facts })],
  providers: [FactsProcessor],
})
export class FactsModule {}
