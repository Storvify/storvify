import { Logger } from '@nestjs/common';
import { ENV } from 'varlock/env';

const logger = new Logger('GoogleChat');

/** Besked til vores Google Chat-space via dens webhook. En fejl logges og kastes ikke. */
export async function notifyGoogleChat(text: string): Promise<void> {
  try {
    const res = await fetch(ENV.GOOGLE_CHAT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) logger.error(`Google Chat webhook failed with ${res.status}`);
  } catch (error) {
    logger.error(`Google Chat webhook failed: ${(error as Error).message}`);
  }
}
