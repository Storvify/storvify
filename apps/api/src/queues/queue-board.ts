import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { QUEUES } from '@storvify/shared';
import { Queue } from 'bullmq';
import { createRemoteJWKSet } from 'jose';
import { ENV } from 'varlock/env';
import { cloudflareAccessGuard } from './access-guard';

const BASE_PATH = '/admin/queues';

/**
 * Bull Board på api'ens /admin/queues, kun bag Cloudflare Access
 * (docs/DEPLOYMENT.md, "Bull Board"). Viser alle køer, også dem api'en ikke
 * selv lægger job i.
 */
export function mountQueueBoard(app: NestExpressApplication) {
  const teamDomain = new URL(ENV.CF_ACCESS_TEAM_DOMAIN).origin;
  const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', teamDomain));
  const queues = Object.values(QUEUES).map(
    (name) => new BullMQAdapter(new Queue(name, { connection: { url: ENV.REDIS_URL } })),
  );

  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(BASE_PATH);
  createBullBoard({ queues, serverAdapter });

  app.use(BASE_PATH, cloudflareAccessGuard(keys, teamDomain, ENV.CF_ACCESS_AUD_QUEUES), serverAdapter.getRouter());
}
