import { socialDraftsDaV16 } from './social-drafts';
import type { PromptDefinition } from './types';

export interface SocialDraftVars extends Record<string, string> {
  idea: string;
  format: string;
  today: string;
  books: string;
  campaigns: string;
  photos: string;
  brand: string;
  recent: string;
  best: string;
}

/**
 * Ét opslag om en idé, lavet med det samme fra editoren i admin. Samme
 * brand-hjerne, formater og fotoregler som ugens udkast (systemteksten deles),
 * men ét emne og ingen dag eller tidsrum; dem vælger vi selv.
 */
// v2: systemteksten fra socialDraftsDaV9 (premium-fotos foretrækkes).
// v3: systemteksten fra socialDraftsDaV10 (linjeskift i overskriften).
// v4: systemteksten fra socialDraftsDaV11 (logoer og elementer).
// v5: systemteksten fra socialDraftsDaV12 (elementernes synlighed).
// v6: systemteksten fra socialDraftsDaV13 (altid foto i billede og reel, opskriften på et opslag, der fanger).
// v7: systemteksten fra socialDraftsDaV15 (opsætningen af tekst og foto).
// v8: systemteksten fra socialDraftsDaV16 (aldrig kryptisk).
export const socialDraftDaV8: PromptDefinition<SocialDraftVars> = {
  id: 'social-draft',
  version: 8,
  locale: 'da',
  system: socialDraftsDaV16.system,
  render: (v) => `Lav ét opslag om denne idé, og skriv tre forskellige bud på det, hver med sin vinkel og overskrift. Vi vælger det bedste.

Idéen:
${v.idea}

Format: ${v.format}. Aldrig audio.

I dag er ${v.today}. Kampagner, der kører nu (brug en kun, hvis idéen handler om den). Profilerne i klammer er dem, kampagnen gælder for:
${v.campaigns || '(ingen)'}

Bøger med samtykke (må bruges, og kun disse):
${v.books || '(ingen)'}

Fotos i biblioteket (vælg kun blandt disse):
${v.photos || '(ingen endnu)'}

Logoer og elementer i biblioteket (vælg kun blandt disse):
${v.brand || '(ingen endnu)'}

Vores seneste opslag (gentag dem ikke):
${v.recent || '(ingen endnu)'}

De opslag, der klarede sig bedst (lær af dem):
${v.best || '(ingen tal endnu)'}

Sæt bookId til bogens id, når et bud bruger en bog fra listen, ellers tom streng. ideaId er altid tom streng. Sæt campaignId til kampagnens id, når et bud handler om en kampagne, ellers tom streng. En anmeldelse eller et citat gengives ordret og uden navn. Felter, et format ikke bruger, er tomme.

Felterne med _en (caption_en, headline_en, body_en, lines_en, slides_en, excerpt_en) er den engelske udgave af de samme felter. Hører buddet til en kampagne, der kun gælder den danske profil, er felterne med _en tomme.`,
};
