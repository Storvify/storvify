import { BASE_PAGES, PAGE_STEPS } from '@storvify/shared';
import { giftPrice } from '@/lib/content';

export { extraPagesPrice } from '@storvify/shared';

// Priserne, som de står på prissiden. Bogens grundpris er den samme som
// gavebevisets. Trinene og abonnementet er besluttet i Notion ("Idé -
// Forretningsmodel og gaver") og i docs/DOMAIN.md, men trinene findes ikke i
// Stripe: dér er der kun grundprisen (STRIPE_PRICE_ID), og api'en lægger
// trinene til i købet. Trinene står i @storvify/shared, så de to er enige.
export const bookPricing = {
  basePages: BASE_PAGES,
  base: giftPrice.amount,
  steps: PAGE_STEPS,
} as const;

export const libraryPricing = { monthly: 29, yearly: 228 } as const;

// Længderne, man kan vælge mellem på prissiden.
export const bookLengths = [10, 20, 30, 40] as const;
