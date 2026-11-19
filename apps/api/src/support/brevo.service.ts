import { Injectable, Logger } from '@nestjs/common';
import { sendBrevoMail } from '@storvify/shared';
import { ENV } from 'varlock/env';

export interface SupportMail {
  to: string;
  subject: string;
  body: string;
  replyTo: string;
}

/**
 * Api'ens mails via den fælles afsendelse (sendBrevoMail i @storvify/shared).
 * Kun ren tekst; Brevo gemmer indholdet i sin log (docs/RETENTION.md).
 */
@Injectable()
export class BrevoService {
  private readonly logger = new Logger(BrevoService.name);

  /** Brevos Message-ID (normaliseret), eller null hvis mailen ikke blev sendt. */
  async send({ to, subject, body, replyTo }: SupportMail): Promise<string | null> {
    const result = await sendBrevoMail(ENV.BREVO_API_KEY, { to, subject, text: body, replyTo });
    if (result.ok) return result.messageId;
    this.logger.error(result.error);
    return null;
  }
}
