import { describe, expect, it } from 'vitest';
import { landingCookie, parseConsent } from './meta-pixel';

describe('landingCookie', () => {
  // Browseren afviser en Secure-cookie på http, så banneret kom igen ved hver
  // genindlæsning, når landingen var åbnet på maskinens IP.
  it('er kun Secure på https', () => {
    expect(landingCookie('sv_marketing', '0', 182, { protocol: 'http:', hostname: '192.168.1.74' })).not.toContain('Secure');
    expect(landingCookie('sv_marketing', '0', 182, { protocol: 'https:', hostname: 'storvify.dk' })).toContain('; Secure');
  });

  it('gælder hele domænet, men på en IP og localhost kun hosten', () => {
    const domain = (hostname: string) => landingCookie('a', '1', 1, { protocol: 'https:', hostname });
    expect(domain('www.storvify.com')).toContain('; domain=.storvify.com');
    expect(domain('localhost')).not.toContain('domain=');
    expect(domain('192.168.1.74')).not.toContain('domain=');
  });
});

describe('parseConsent', () => {
  // Cookies fra før samtykkeloggen har intet id og må ikke give et nyt spørgsmål.
  it('læser valget med og uden id', () => {
    expect(parseConsent('1')).toEqual({ granted: true });
    expect(parseConsent('0.abcdefgh-1234')).toEqual({ granted: false, id: 'abcdefgh-1234' });
    expect(parseConsent('1; domain=evil')).toBeNull();
    expect(parseConsent(undefined)).toBeNull();
  });
});
