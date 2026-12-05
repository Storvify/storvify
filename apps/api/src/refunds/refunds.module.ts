import { Module } from '@nestjs/common';
import { RefundsController } from './refunds.controller';
import { RefundsService } from './refunds.service';
import { stripeProvider } from './stripe';

// Refusion af køb i admin (#86). Webhooken i SampleModule sender Stripes
// refusionshændelser hertil.
@Module({
  controllers: [RefundsController],
  providers: [RefundsService, stripeProvider],
  exports: [RefundsService],
})
export class RefundsModule {}
