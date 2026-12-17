import type { InboundMail } from '@storvify/shared';
import PostalMime, { type Email } from 'postal-mime';

/**
 * En rå mail → body til POST /inbound-mail (InboundMailSchema). `to` og `from`
 * er konvolutten, så `to` har tokenet fra support+<token>@storvify.com, også
 * når mailklienten skriver noget andet i To-headeren.
 */
export async function toBody(
  raw: ArrayBuffer,
  envelope: { from: string; to: string },
): Promise<InboundMail> {
  const mail = await PostalMime.parse(raw);
  return {
    to: envelope.to,
    from: envelope.from,
    fromName: mail.from?.name || null,
    subject: mail.subject ?? '',
    text: mail.text ?? '',
    html: mail.html ?? null,
    // Uden Message-ID fanger en hash af rå-mailen stadig dubletter.
    messageId: mail.messageId || (await sha256(raw)),
    inReplyTo: mail.inReplyTo || null,
    references: (mail.references ?? '').split(/\s+/).filter(Boolean),
    senderVerified: senderVerified(mail, envelope.from),
  };
}

/**
 * Afsenderen er bekræftet, når Cloudflares DMARC-tjek bestod for From-headeren,
 * og konvolutten har samme adresse. Cloudflare sætter sit resultat øverst som
 * Authentication-Results fra mx.cloudflare.net. Kun det første felt tæller:
 * afsenderen kan selv skrive falske felter længere nede i mailen.
 */
function senderVerified(mail: Email, envelopeFrom: string): boolean {
  const first = mail.headers.find((header) => header.key === 'authentication-results');
  const [authserv, ...results] = (first?.value ?? '').split(';').map((part) => part.trim());
  if (!/^mx\.cloudflare\.net(\s+\d+)?$/i.test(authserv ?? '')) return false;
  if (!results.some((result) => /^dmarc=pass\b/i.test(result))) return false;
  const from = mail.from?.address?.trim().toLowerCase();
  return Boolean(from) && from === envelopeFrom.trim().toLowerCase();
}

async function sha256(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
