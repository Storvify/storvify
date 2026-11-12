import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { clientIp } from './gifts-public.controller';

const req = (headers: Record<string, string>) =>
  ({ headers, socket: { remoteAddress: '10.0.0.1' } }) as unknown as Request;

describe('klientens IP til rate-limit', () => {
  it('bruger Cloudflares adresse for besøgende, ikke kantserverens', () => {
    expect(clientIp(req({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '1.2.3.4, 172.68.0.9' }))).toBe('1.2.3.4');
  });

  it('bruger den sidste adresse i x-forwarded-for uden Cloudflare', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 5.5.5.5' }))).toBe('5.5.5.5');
  });
});
