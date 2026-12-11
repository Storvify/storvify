import './instrument';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import {
  isLocalDevHost,
  MAX_AUDIO_BYTES,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SupportAttachmentMimeSchema,
} from '@storvify/shared';
import { ENV } from 'varlock/env';
import { AppModule } from './app.module';
import { isDev } from './common/app-url';
import { mountQueueBoard } from './queues/queue-board';

async function bootstrap() {
  // rawBody: Stripe-webhooken tjekker signaturen over den rå body.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  const origins = [ENV.APP_URL, ENV.ADMIN_URL, ENV.WEB_URL_DA, ENV.WEB_URL_EN].map(
    (url) => new URL(url).origin,
  );
  // I dev åbnes appene både på localhost og på maskinens IP, og IP'en kan
  // skifte, mens api'en kører. Derfor tillades enhver lokal host på appenes
  // porte. Api'en kører kun på http i dev; i prod er alt https, og kun listen
  // gælder.
  const ports = new Set(origins.map((origin) => new URL(origin).port));
  app.enableCors({
    origin: (origin, callback) => {
      const url = origin ? new URL(origin) : null;
      const allowed =
        !url ||
        origins.includes(url.origin) ||
        (isDev && isLocalDevHost(url.hostname) && ports.has(url.port));
      callback(null, allowed);
    },
    credentials: true,
  });
  // Lydsvar sendes som rå body (kun audio/*). Større filer afvises med 413,
  // før de rammer controlleren.
  app.useBodyParser('raw', { type: 'audio/*', limit: MAX_AUDIO_BYTES });
  // Vedhæftninger i sager sendes også som rå body, kun de tilladte typer.
  app.useBodyParser('raw', { type: SupportAttachmentMimeSchema.options, limit: SUPPORT_ATTACHMENT_MAX_BYTES });
  // Indgående mails (POST /inbound-mail) har hele teksten og HTML med og kan
  // være langt over standardgrænsen på 100 kB. En 413 ville tabe mailen, fordi
  // Workeren kun prøver igen ved 5xx.
  app.useBodyParser('json', { limit: '10mb' });
  // Api'en skal aldrig i søgemaskiner, heller ikke Bull Board.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  mountQueueBoard(app);
  app.enableShutdownHooks();

  await app.listen(ENV.PORT);
  console.log(`api listening on http://localhost:${ENV.PORT}`);
}

void bootstrap();
