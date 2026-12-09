import type { Locale } from '@storvify/shared';

/**
 * Beskeden til dispositionen (fase 3, prompten `outline`), når et forslag
 * mangler en plads til nogle begivenheder eller citater. gaps er "forslag:
 * faktum" adskilt med komma, fx "1: F3, 1: F7". Samme sprog som bogen.
 */
export const outlinePlaceFactsV1: Record<Locale, (gaps: string) => string> = {
  da: (gaps) =>
    `Disse fakta mangler et kapitel (forslag: faktum): ${gaps}. ` +
    'Placer dem, og send alle forslag igen.',
  en: (gaps) =>
    `These facts have no chapter (proposal: fact): ${gaps}. ` +
    'Place them, and send all proposals again.',
};
