import { giftPrice } from '@/lib/content';

// Priserne, som de står på prissiden. Bogens grundpris er den samme som
// gavebevisets. Trinene og abonnementet er besluttet i Notion ("Idé -
// Forretningsmodel og gaver") og i docs/DOMAIN.md, men trinene findes ikke i
// Stripe endnu: dér er der kun én pris (STRIPE_PRICE_ID).
export const bookPricing = {
  basePages: 10,
  base: giftPrice.amount,
  steps: [
    { pages: 2, amount: 19 },
    { pages: 5, amount: 29 },
    { pages: 10, amount: 49 },
  ],
} as const;

export const libraryPricing = { monthly: 29, yearly: 228 } as const;

// Længderne, man kan vælge mellem på prissiden.
export const bookLengths = [10, 20, 30, 40] as const;

/** Billigste kombination af trin, der giver mindst `extraPages` sider ekstra. */
export function extraPagesPrice(extraPages: number): number {
  const best = [0];
  for (let n = 1; n <= extraPages; n++) {
    best[n] = Math.min(
      ...bookPricing.steps.map((step) => step.amount + best[Math.max(0, n - step.pages)]!),
    );
  }
  return best[extraPages]!;
}
