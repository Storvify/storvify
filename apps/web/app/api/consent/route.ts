import { landingCookie, MARKETING_CONSENT_COOKIE, MARKETING_CONSENT_DAYS, parseConsent } from '@storvify/shared';

/**
 * Sætter cookievalget igen fra serveren, for Safari sletter en cookie sat fra
 * JavaScript efter 7 dage. Gemmer intet; samtykkeloggen skrives af api'en. Kun fra vores egen side.
 */
export async function POST(request: Request) {
  const origin = request.headers.get('origin') ?? '';
  const url = URL.canParse(origin) ? new URL(origin) : null;
  const value = await request.text();
  if (!url || url.host !== request.headers.get('host') || !parseConsent(value)) {
    return new Response(null, { status: 400 });
  }
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': landingCookie(MARKETING_CONSENT_COOKIE, value, MARKETING_CONSENT_DAYS, url) },
  });
}
