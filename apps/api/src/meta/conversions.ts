import { Logger } from '@nestjs/common';
import { META_GRAPH_URL as GRAPH, type MetaEvent } from '@storvify/shared';
import { ENV } from 'varlock/env';

const logger = new Logger('MetaConversions');

/**
 * Sender en hændelse til Conversions API. Gør intet, før META_PIXEL_ID er sat.
 * Kun Metas egne cookie-id'er, ip og browser; ingen mail eller navn. En fejl
 * logges og kastes ikke, så siden aldrig venter på Meta.
 */
export async function sendMetaEvent(event: MetaEvent, ip: string, userAgent: string): Promise<void> {
  const pixelId = ENV.META_PIXEL_ID;
  if (!pixelId) return;
  const body = {
    data: [
      {
        event_name: event.eventName,
        event_id: event.eventId,
        event_time: Math.floor(Date.now() / 1000),
        event_source_url: event.url,
        action_source: 'website',
        user_data: {
          client_ip_address: ip,
          client_user_agent: userAgent,
          ...(event.fbp ? { fbp: event.fbp } : {}),
          ...(event.fbc ? { fbc: event.fbc } : {}),
        },
      },
    ],
    access_token: ENV.META_SYSTEM_USER_TOKEN,
  };
  try {
    const res = await fetch(`${GRAPH}/${pixelId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) logger.error(`Conversions API failed with ${res.status}: ${await res.text()}`);
  } catch (error) {
    logger.error(`Conversions API failed: ${(error as Error).message}`);
  }
}
