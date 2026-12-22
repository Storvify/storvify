import { SUPPORT_EMAIL } from './legal';
import { normalizeMessageId } from './support';

// Den ene afsendelse af vores mails (#59): svar fra admin og invitationer fra
// api'en, bog- og gavemails fra workeren. Kun api og worker kalder den, fordi
// kun de har BREVO_API_KEY. Nøglen gives med, så her er ingen hemmeligheder.

export interface OutgoingMail {
  to: string;
  subject: string;
  // Tekstudgaven sendes altid med.
  text: string;
  html?: string;
  // Afsenderen: support@ for det, kunden kan svare på (svar fra admin,
  // testmailen), noreply@ for resten (ordrer, bøger, gavekort, invitationer).
  // Standard er support.
  from?: 'support' | 'noreply';
  // Uden reply-to svarer kunden til afsenderen.
  replyTo?: string;
  // Filer med (base64). Navnet skal have filtypen, som Brevo kræver.
  attachments?: { name: string; content: string }[];
}

export type MailResult = { ok: true; messageId: string } | { ok: false; error: string };

/** Afsender for mails, man ikke skal svare på. Hjælpen står i footeren. */
export const NOREPLY_EMAIL = 'noreply@storvify.com';

/**
 * Sender én mail fra Storvify <support@storvify.com> eller <noreply@storvify.com> med Brevos HTTP-API.
 * Kaster aldrig; kalderen logger fejlen, så en mail aldrig stopper en bog
 * eller et svar. Fejlen har kun status og Brevos fejlkode, aldrig indhold.
 */
export async function sendBrevoMail(apiKey: string, mail: OutgoingMail): Promise<MailResult> {
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Storvify', email: mail.from === 'noreply' ? NOREPLY_EMAIL : SUPPORT_EMAIL },
        to: [{ email: mail.to }],
        ...(mail.replyTo && { replyTo: { email: mail.replyTo } }),
        subject: mail.subject,
        textContent: mail.text,
        ...(mail.html && { htmlContent: mail.html }),
        ...(mail.attachments?.length && { attachment: mail.attachments }),
      }),
    });
    if (!response.ok) {
      const { code } = (await response.json().catch(() => ({}))) as { code?: string };
      return { ok: false, error: `Brevo svarede ${response.status} ${code ?? ''}`.trim() };
    }
    const { messageId } = (await response.json()) as { messageId: string };
    return { ok: true, messageId: normalizeMessageId(messageId) };
  } catch (error) {
    return { ok: false, error: `Brevo kunne ikke nås: ${(error as Error).name}` };
  }
}
