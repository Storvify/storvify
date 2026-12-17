import { describe, expect, it } from 'vitest';
import { toBody } from './to-body';

const raw = [
  'From: Inger Hansen <inger@example.com>',
  'To: Storvify <support@storvify.com>',
  'Subject: Re: Din henvendelse',
  'References: <a1@brevo.com>  <a2@brevo.com>',
  'Content-Type: text/plain; charset=utf-8',
  '',
  'Tak for svaret.',
  '',
].join('\r\n');

describe('toBody', () => {
  it('bygger body fra konvolutten og rå-mailen, og manglende felter bliver null', async () => {
    const bytes = new TextEncoder().encode(raw).buffer as ArrayBuffer;
    const body = await toBody(bytes, {
      from: 'inger@example.com',
      to: 'support+abc123abc123@storvify.com',
    });

    expect(body).toEqual({
      to: 'support+abc123abc123@storvify.com',
      from: 'inger@example.com',
      fromName: 'Inger Hansen',
      subject: 'Re: Din henvendelse',
      text: expect.stringContaining('Tak for svaret.'),
      html: null,
      messageId: expect.stringMatching(/^[0-9a-f]{64}$/),
      inReplyTo: null,
      references: ['<a1@brevo.com>', '<a2@brevo.com>'],
      senderVerified: false,
    });
    // Samme mail giver samme hash, så dubletter uden Message-ID fanges.
    expect((await toBody(bytes, { from: '', to: '' })).messageId).toBe(body.messageId);
  });

  // Afsenderen kan selv skrive Authentication-Results i mailen. Kun det felt,
  // Cloudflare sætter øverst, må afgøre, om afsenderen er bekræftet.
  it('afsenderen er kun bekræftet af Cloudflares øverste DMARC-resultat for samme adresse', async () => {
    const withResults = (...fields: string[]) =>
      new TextEncoder().encode([...fields, raw].join('\r\n')).buffer as ArrayBuffer;
    const envelope = { from: 'Inger@Example.com', to: 'support@storvify.com' };
    const pass = 'Authentication-Results: mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass header.from=example.com';
    const fail = 'Authentication-Results: mx.cloudflare.net; spf=fail; dkim=none; dmarc=fail header.from=example.com';

    expect((await toBody(withResults(pass), envelope)).senderVerified).toBe(true);
    expect((await toBody(withResults(fail, pass), envelope)).senderVerified).toBe(false);
    expect((await toBody(withResults(pass.replace('mx.cloudflare.net', 'mx.example.com')), envelope)).senderVerified).toBe(false);
    expect((await toBody(withResults(pass), { ...envelope, from: 'bo@example.com' })).senderVerified).toBe(false);
  });
});
