import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ENV } from 'varlock/env';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const origins = [ENV.APP_URL, ENV.ADMIN_URL, ENV.WEB_URL_DA, ENV.WEB_URL_EN].map(
    (url) => new URL(url).origin,
  );
  // pnpm dev peger URL'erne på maskinens IP (scripts/dev-host.mjs), men appen
  // åbnes også på localhost, så lokalt (http) tillades localhost-udgaven også.
  // I prod er alt https, og listen er uændret.
  if (new URL(ENV.APP_URL).protocol === 'http:') {
    origins.push(
      ...origins.map((origin) => {
        const url = new URL(origin);
        url.hostname = 'localhost';
        return url.origin;
      }),
    );
  }
  app.enableCors({ origin: origins, credentials: true });
  app.enableShutdownHooks();

  await app.listen(ENV.PORT);
  console.log(`api listening on http://localhost:${ENV.PORT}`);
}

void bootstrap();
