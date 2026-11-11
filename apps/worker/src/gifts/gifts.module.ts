import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { GiftsProcessor } from './gifts.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.gifts })],
  providers: [GiftsProcessor],
})
export class GiftsModule {}
