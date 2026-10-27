import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ENV } from 'varlock/env';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: [ENV.APP_URL, ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => new URL(url).origin),
    credentials: true,
  });
  app.enableShutdownHooks();

  await app.listen(ENV.PORT);
  console.log(`api listening on http://localhost:${ENV.PORT}`);
}

void bootstrap();
