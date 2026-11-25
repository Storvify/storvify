import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AssetsModule } from './assets.module';

let app: INestApplication;
let base: string;

beforeAll(async () => {
  app = await NestFactory.create(AssetsModule, { logger: false });
  await app.listen(0);
  base = `${await app.getUrl()}/assets`;
});

afterAll(() => app.close());

describe('assets', () => {
  // Cloudflare gemte en 404 for testguiden i et år, fordi den fik samme
  // cache-header som et rigtigt ikon.
  it('lader ikke Cloudflare gemme en ukendt fil', async () => {
    const response = await fetch(`${base}/brugertest-99.pdf`);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control') ?? '').not.toContain('immutable');
  });
});
