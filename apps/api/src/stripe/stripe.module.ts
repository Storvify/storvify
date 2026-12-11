import { Module } from '@nestjs/common';
import Stripe from 'stripe';
import { ENV } from 'varlock/env';

/** Stripe-klienten. Et token, så testene kan give en falsk. */
export const STRIPE = Symbol('STRIPE');

/** Én Stripe-klient til køb af bøger og gavekort og til refusioner. */
@Module({
  providers: [{ provide: STRIPE, useFactory: () => new Stripe(ENV.STRIPE_SECRET_KEY) }],
  exports: [STRIPE],
})
export class StripeModule {}
