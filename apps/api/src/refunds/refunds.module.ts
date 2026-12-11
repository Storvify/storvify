import { Module } from '@nestjs/common';
import { RefundsController } from './refunds.controller';
import { RefundsService } from './refunds.service';
import { StripeModule } from '../stripe/stripe.module';

// Refusion af køb i admin (#86). Webhooken i SampleModule sender Stripes
// refusionshændelser hertil.
@Module({
  imports: [StripeModule],
  controllers: [RefundsController],
  providers: [RefundsService],
  exports: [RefundsService],
})
export class RefundsModule {}
