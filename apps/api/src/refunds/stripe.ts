import Stripe from 'stripe';
import { ENV } from 'varlock/env';

/** Stripe-klienten til refusioner. Et token, så testene kan give en falsk. */
export const STRIPE = Symbol('STRIPE');

export const stripeProvider = {
  provide: STRIPE,
  useFactory: () => new Stripe(ENV.STRIPE_SECRET_KEY),
};
