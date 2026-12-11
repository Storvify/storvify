import { extraPagesPrice, type Locale } from '@storvify/shared';
import type Stripe from 'stripe';
import da from './i18n/da.json';
import en from './i18n/en.json';

const MESSAGES: Record<Locale, typeof da> = { da, en };

/**
 * Linjen i Stripe Checkout for siderne ud over grundprisens, med beløbet fra
 * koden (docs/DOMAIN.md, "Sider og pris"). Ingen linje, når de ikke koster noget.
 * Bruges ved køb af en bog og af et gavekort.
 */
export function extraPagesLine(
  locale: Locale,
  extraPages: number,
  currency: string,
): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const amount = extraPagesPrice(extraPages);
  if (amount <= 0) return [];
  const name = MESSAGES[locale]['checkout.extraPages'].replaceAll('{pages}', String(extraPages));
  return [{ price_data: { currency, unit_amount: amount * 100, product_data: { name } }, quantity: 1 }];
}

/** Navnet på rabatten i Stripe Checkout, når kredit trækkes fra prisen. */
export function creditCouponName(locale: Locale): string {
  return MESSAGES[locale]['checkout.credit'];
}
