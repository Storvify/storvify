import { Logger } from '@nestjs/common';
import { ENV } from 'varlock/env';

/** Afsender og modtager for vores egne beskeder. Svar kommer ind via Cloudflare Email Routing. */
export const SUPPORT_EMAIL = 'support@storvify.com';

const logger = new Logger('Mail');

interface Mail {
  to: string;
  subject: string;
  text: string;
  // Valgfri HTML-udgave; tekstudgaven sendes altid med.
  html?: string;
}

/**
 * Sender én mail med Brevos HTTP-API. En fejl logges og kastes ikke, så en
 * mail aldrig stopper en bog.
 */
export async function sendMail(mail: Mail): Promise<boolean> {
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': ENV.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Storvify', email: SUPPORT_EMAIL },
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        ...(mail.html && { htmlContent: mail.html }),
      }),
    });
    if (!response.ok) {
      logger.error(
        `Brevo rejected the mail "${mail.subject}": ${response.status} ${await response.text()}`,
      );
      return false;
    }
    return true;
  } catch (err) {
    logger.error(
      `Could not send the mail "${mail.subject}": ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}
