import type { InboundMail } from '@storvify/shared';
import PostalMime from 'postal-mime';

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
  };
}

async function sha256(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
