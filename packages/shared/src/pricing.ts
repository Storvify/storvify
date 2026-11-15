import { WORDS_PER_PAGE } from './chapters';
import { BookTemplateIdSchema } from './template';
import { TARGET_WORDS } from './writing';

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
 * Sidetallet, en bog af den type skrives til, og som prisen følger.
 * books.template er tekst, så en ukendt type regnes som grundproduktet.
 */
export function bookPages(templateId: string): number {
  const id = BookTemplateIdSchema.safeParse(templateId);
  return TARGET_WORDS[id.success ? id.data : 'one-chapter'] / WORDS_PER_PAGE;
}

/** Det, bogtypen koster oven i grundprisen, i hele kroner. */
export function bookExtraPrice(templateId: string): number {
  return extraPagesPrice(bookPages(templateId) - BASE_PAGES);
}
