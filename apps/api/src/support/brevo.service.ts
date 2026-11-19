import { Injectable, Logger } from '@nestjs/common';
import { normalizeMessageId, SUPPORT_EMAIL } from '@storvify/shared';
import { ENV } from 'varlock/env';

export interface SupportMail {
  to: string;
  subject: string;
  body: string;
  // Reply-adressen med trådens token, så kundens svar finder tråden.
  replyTo: string;
  // Billeder, vi sender med fra admin. Navnet skal have filtypen, som Brevo kræver.
  attachments?: { name: string; content: Buffer }[];
}

/**
 * Sender mails via Brevos transactional API. Ren tekst og evt. billeder fra
 * admin; Brevo gemmer indholdet i sin log (docs/RETENTION.md).
 */
@Injectable()
export class BrevoService {
  private readonly logger = new Logger(BrevoService.name);

  /** Brevos Message-ID (normaliseret), eller null hvis Brevo afviste mailen. */
  async send({ to, subject, body, replyTo, attachments = [] }: SupportMail): Promise<string | null> {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': ENV.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Storvify', email: SUPPORT_EMAIL },
          replyTo: { email: replyTo },
          to: [{ email: to }],
          subject,
          textContent: body,
          ...(attachments.length > 0 && {
            attachment: attachments.map((file) => ({ name: file.name, content: file.content.toString('base64') })),
          }),
        }),
      });
      if (!res.ok) {
        // Aldrig indhold i logs, kun status og Brevos fejlkode.
        const { code } = (await res.json().catch(() => ({}))) as { code?: string };
        this.logger.error(`Brevo svarede ${res.status} ${code ?? ''}`.trim());
        return null;
      }
      const { messageId } = (await res.json()) as { messageId: string };
      return normalizeMessageId(messageId);
    } catch (error) {
      this.logger.error(`Brevo kunne ikke nås: ${(error as Error).name}`);
      return null;
    }
  }
}
