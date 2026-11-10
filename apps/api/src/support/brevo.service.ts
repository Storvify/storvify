import { Injectable, Logger } from '@nestjs/common';
import { SUPPORT_EMAIL } from '@storvify/shared';
import { ENV } from 'varlock/env';

export interface SupportMail {
  to: string;
  subject: string;
  body: string;
}

/**
 * Sender mails via Brevos transactional API. Kun ren tekst; Brevo gemmer
 * indholdet i sin log (docs/RETENTION.md).
 */
@Injectable()
export class BrevoService {
  private readonly logger = new Logger(BrevoService.name);

  /** Brevos message-id, eller null hvis Brevo afviste mailen. */
  async send({ to, subject, body }: SupportMail): Promise<string | null> {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': ENV.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Storvify', email: SUPPORT_EMAIL },
          replyTo: { email: SUPPORT_EMAIL },
          to: [{ email: to }],
          subject,
          textContent: body,
        }),
      });
      if (!res.ok) {
        // Aldrig indhold i logs, kun status.
        this.logger.error(`Brevo svarede ${res.status}`);
        return null;
      }
      const { messageId } = (await res.json()) as { messageId: string };
      return messageId;
    } catch (error) {
      this.logger.error(`Brevo kunne ikke nås: ${(error as Error).name}`);
      return null;
    }
  }
}
