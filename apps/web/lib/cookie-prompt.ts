import { MARKETING_CONSENT_COOKIE } from '@storvify/shared';

// Cookiebanneret vises fra første tegning, ikke først når React har hydreret
// (det tog for lang tid på mobil). Scriptet i <head> sætter data-cookie-prompt
// på <html>, når der ikke er truffet et valg, og CSS viser banneret
// (.sv-cookie-banner i globals.css). Samme mønster som signedInScript.
// Ligger uden for meta-pixel.tsx, fordi en værdi fra en 'use client'-fil ikke
// kan læses som tekst i server-layoutet.
export const cookiePromptScript = `if(!/(?:^|; )${MARKETING_CONSENT_COOKIE}=[01](?:[.;]|$)/.test(document.cookie))document.documentElement.dataset.cookiePrompt=''`;
