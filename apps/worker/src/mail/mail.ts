import { Logger } from '@nestjs/common';
import { sendBrevoMail, SUPPORT_EMAIL, type OutgoingMail } from '@storvify/shared';
import { ENV } from 'varlock/env';

/** Afsender og modtager for vores egne beskeder. Svar kommer ind via Cloudflare Email Routing. */
export { SUPPORT_EMAIL };

const logger = new Logger('Mail');

/**
 * Sender én mail via den fælles afsendelse (sendBrevoMail i @storvify/shared).
 * En fejl logges og kastes ikke, så en mail aldrig stopper en bog.
 */
export async function sendMail(mail: Omit<OutgoingMail, 'replyTo'>): Promise<boolean> {
  const result = await sendBrevoMail(ENV.BREVO_API_KEY, mail);
  if (!result.ok) logger.error(`${result.error} for the mail "${mail.subject}"`);
  return result.ok;
}
