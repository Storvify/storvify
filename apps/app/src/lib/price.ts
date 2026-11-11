import type { BookPrice } from '@storvify/shared';

/** Prisen fra Stripe som tekst, fx "499 kr.". Hele kroner uden decimaler. */
export function formatPrice(price: NonNullable<BookPrice>, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: price.currency.toUpperCase(),
    maximumFractionDigits: price.amount % 100 === 0 ? 0 : 2,
  }).format(price.amount / 100);
}
