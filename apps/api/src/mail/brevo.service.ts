import { Injectable, Logger } from '@nestjs/common';
import { sendBrevoMail } from '@storvify/shared';
import { ENV } from 'varlock/env';

export interface SupportMail {
  to: string;
  subject: string;
  // Tekstudgaven. HTML'en er i den fælles ramme (mail-layout.ts).
  body: string;
  html: string;
  // Uden reply-to svarer modtageren til afsenderen.
  replyTo?: string;
  // Se OutgoingMail i @storvify/shared. Standard er support.
  from?: 'support' | 'noreply';
  // Billeder, vi sender med fra admin. Navnet skal have filtypen, som Brevo kræver.
  attachments?: { name: string; content: Buffer }[];
}

/**
 * Api'ens mails via den fælles afsendelse (sendBrevoMail i @storvify/shared).
 * HTML med tekstudgave og evt. billeder fra admin; Brevo gemmer indholdet i sin log
 * (docs/RETENTION.md).
 */
@Injectable()
export class BrevoService {
  private readonly logger = new Logger(BrevoService.name);

  /** Brevos Message-ID (normaliseret), eller null hvis mailen ikke blev sendt. */
  async send({ to, subject, body, html, replyTo, from, attachments = [] }: SupportMail): Promise<string | null> {
    const result = await sendBrevoMail(ENV.BREVO_API_KEY, {
      to,
      subject,
      text: body,
      html,
      from,
      replyTo,
      attachments: attachments.map((file) => ({ name: file.name, content: file.content.toString('base64') })),
    });
    if (result.ok) return result.messageId;
    this.logger.error(result.error);
    return null;
  }
}
