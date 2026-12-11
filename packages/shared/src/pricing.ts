import { WORDS_PER_PAGE } from './chapters';
import { BookTemplateIdSchema } from './template';
import { LENGTH_TOLERANCE, TARGET_WORDS } from './writing';

/**
 * Sider og pris (docs/DOMAIN.md, "Sider og pris"): grundprisen dækker
 * BASE_PAGES sider, og en længere bog koster mere i trin. Prissiden på
 * landingen og købet i api'en regner ud fra det samme.
 */
export const BASE_PAGES = 10;

/** Trinene, en bog kan gøres længere med. Beløb i hele kroner. */
export const PAGE_STEPS = [
  { pages: 5, amount: 29 },
  { pages: 10, amount: 49 },
] as const;

/** Billigste kombination af trin, der giver mindst `extraPages` sider ekstra. */
export function extraPagesPrice(extraPages: number): number {
  const best = [0];
  for (let n = 1; n <= extraPages; n++) {
    best[n] = Math.min(
      ...PAGE_STEPS.map((step) => step.amount + best[Math.max(0, n - step.pages)]!),
    );
  }
  return best[Math.max(0, extraPages)]!;
}

/**
 * Et gavekorts værdi i øre (docs/DOMAIN.md, "Kredit"): det, køberen betalte,
 * eller for et udstedt gavekort grundprisen plus prisen for de ekstra sider.
 * Null, når et udstedt gavekort ikke kan værdisættes uden grundprisen.
 */
export function giftValue(
  gift: { amount: number | null; currency: string | null; extraPages: number },
  base: { amount: number; currency: string } | null,
): { amount: number; currency: string } | null {
  if (gift.amount !== null && gift.currency) return { amount: gift.amount, currency: gift.currency };
  if (!base) return null;
  return { amount: base.amount + extraPagesPrice(gift.extraPages) * 100, currency: base.currency };
}

/**
 * Sider, en gave kan gøres længere med (docs/DOMAIN.md, "Gavekort"). Køberen
 * af gavekortet kan vælge hvert trin i PAGE_STEPS for sig og begge, så
 * modtagerens bog skrives op til 15 sider længere.
 */
export const GIFT_EXTRA_PAGES = [0, 5, 10, 15] as const;

/**
 * Så mange sider kan en bog højst gøres længere end bogtypens ved købet
 * (docs/DOMAIN.md, "Sider og pris"). Samme loft som gavens ekstra sider, som
 * skrivningen allerede kan.
 */
export const MAX_EXTRA_PAGES = 15;

/** Prisen for en bog på så mange sider i øre: grundprisen plus trinene over BASE_PAGES. */
export function pagesPrice(baseAmount: number, pages: number): number {
  return baseAmount + extraPagesPrice(pages - BASE_PAGES) * 100;
}

/**
 * Sidetallet, en bog af den type skrives til, og som prisen følger, plus de
 * ekstra sider fra en gave (books.extra_pages). books.template er tekst, så
 * en ukendt type regnes som grundproduktet.
 */
export function bookPages(templateId: string, extraPages = 0): number {
  const id = BookTemplateIdSchema.safeParse(templateId);
  return TARGET_WORDS[id.success ? id.data : 'one-chapter'] / WORDS_PER_PAGE + extraPages;
}

/**
 * Ordtallet, skrivningen sigter efter. Det ligger så meget over bogens
 * længde, at kapitler i bunden af tolerancen stadig giver hele sidetallet
 * (docs/DOMAIN.md, "Sider og pris": en bog er mindst 10 sider).
 */
export function writingWords(templateId: string, extraPages = 0): number {
  return Math.ceil((bookPages(templateId, extraPages) * WORDS_PER_PAGE) / (1 - LENGTH_TOLERANCE));
}

