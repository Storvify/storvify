import {
  BASE_PAGES,
  bookPages,
  BookTemplateIdSchema,
  MAX_EXTRA_PAGES,
  PAGE_STEPS,
} from '@storvify/shared';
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

// Længderne, man kan vælge mellem på prissiden: fra BASE_PAGES i spring på 10
// op til den længste bog, der kan købes (den længste bogtype plus
// MAX_EXTRA_PAGES, docs/DOMAIN.md, "Sider og pris").
const maxPages =
  Math.max(...BookTemplateIdSchema.options.map((id) => bookPages(id))) + MAX_EXTRA_PAGES;
export const bookLengths = Array.from(
  { length: Math.floor((maxPages - BASE_PAGES) / 10) + 1 },
  (_, i) => BASE_PAGES + i * 10,
);
