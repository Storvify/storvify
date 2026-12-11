// Bundens tre pladser i interviewet: før optagelsen (svar, mikrofon, skriv) og
// under den (start forfra, pause / fortsæt, færdig) i RecordingCard. Begge
// bruger målene her, så knapperne står præcis samme sted, når man skifter.
// Minderne i Fortæl frit (pages/book/memories.tsx) har samme bund.

// Rækken: midten følger knappen, siderne deler resten.
export const SLOTS = 'grid w-full max-w-sm grid-cols-[1fr_auto_1fr] items-start justify-items-center';

// Én plads i bunden: cirklen og teksten under den er ét trykfelt. Fokusringen
// til tastaturet står rundt om cirklen (FOCUS), ikke som en kasse om pladsen.
export const SLOT = 'group flex flex-col items-center rounded-2xl px-2 py-1 outline-none';
const FOCUS =
  'group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-base-content';

// Midten: den store knap, mindre på en lav telefon.
export const MAIN_SLOT = 'gap-3 max-sm:short:gap-1.5';
export const MAIN_CIRCLE = `flex size-[88px] items-center justify-center rounded-full transition group-active:scale-95 max-sm:short:size-[68px] lg:size-24 lg:short:size-[88px] ${FOCUS}`;
export const MAIN_ICON = 'size-9 max-sm:short:size-7 lg:size-10 lg:short:size-9';
export const MAIN_LABEL = 'text-[19px] font-medium max-sm:short:text-[17px]';

// Sidepladserne er lavere end midten og står ud for dens midte, også når
// midten er mindre på en lav telefon.
export const SIDE_SLOT = 'mt-5 gap-1.5 max-sm:short:mt-2.5 lg:mt-6';
export const SIDE_CIRCLE = `relative flex size-12 items-center justify-center rounded-full border border-base-300 bg-base-100 transition-colors group-hover:border-base-content/20 group-active:scale-95 ${FOCUS}`;
export const SIDE_LABEL = 'text-[13px] font-medium sv-muted';
