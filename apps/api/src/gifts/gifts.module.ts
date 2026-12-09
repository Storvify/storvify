import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { SampleModule } from '../sample/sample.module';
import { StripeModule } from '../stripe/stripe.module';
import { GiftsPublicController } from './gifts-public.controller';
import { GiftsController } from './gifts.controller';
import { GiftsService } from './gifts.service';

@Module({
  imports: [SampleModule, StripeModule, BullModule.registerQueue({ name: QUEUES.gifts })],
  controllers: [GiftsController, GiftsPublicController],
  providers: [GiftsService],
})
export class GiftsModule {}
