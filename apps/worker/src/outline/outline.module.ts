import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { OutlineProcessor } from './outline.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.outline })],
  providers: [OutlineProcessor],
})
export class OutlineModule {}
