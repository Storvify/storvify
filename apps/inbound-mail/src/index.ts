import type { InboundMail } from '@storvify/shared';
import { toBody } from './to-body';

interface Env {
  API_URL: string;
  INBOUND_MAIL_SECRET: string;
  PENDING_MAIL: KVNamespace;
}

// done = api'en har mailen (2xx), rejected = 4xx (forkert secret eller body;
// sendes ikke igen), retry = 5xx, timeout eller netværk.
type Outcome = 'done' | 'rejected' | 'retry';

async function post(mail: InboundMail, env: Env): Promise<Outcome> {
  try {
    const response = await fetch(`${env.API_URL}/inbound-mail`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.INBOUND_MAIL_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(mail),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return 'done';
    if (response.status < 500) {
      console.error(`api'en afviste ${mail.messageId}: ${response.status} ${await response.text()}`);
      return 'rejected';
    }
    console.warn(`api'en svarede ${response.status} for ${mail.messageId}`);
    return 'retry';
  } catch (error) {
    console.warn(`Kunne ikke nå api'en for ${mail.messageId}: ${String(error)}`);
    return 'retry';
  }
}

export default {
  // Email Routing: support@storvify.com (og support+<token>@) → her. Workeren
  // gemmer intet selv; api'en ejer tråden.
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    // Autosvar (ferie, fravær) må ikke starte et loop eller lave nye tråde.
    const autoSubmitted = message.headers.get('auto-submitted');
    if (autoSubmitted && autoSubmitted.trim().toLowerCase() !== 'no') return;

    const raw = await new Response(message.raw).arrayBuffer();
    const mail = await toBody(raw, { from: message.from, to: message.to });
    // Kan api'en ikke tage imod nu, venter mailen i KV til cron'en.
    if ((await post(mail, env)) === 'retry') {
      await env.PENDING_MAIL.put(mail.messageId, JSON.stringify(mail));
    }
  },

  // Hvert 5. minut: send ventende mails igen. 2xx og 4xx fjerner dem.
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    let cursor: string | undefined;
    do {
      const page = await env.PENDING_MAIL.list({ cursor });
      for (const { name } of page.keys) {
        const mail = await env.PENDING_MAIL.get<InboundMail>(name, 'json');
        if (!mail) continue;
        if ((await post(mail, env)) !== 'retry') await env.PENDING_MAIL.delete(name);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  },
} satisfies ExportedHandler<Env>;
