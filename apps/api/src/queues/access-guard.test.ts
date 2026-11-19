import type { NextFunction, Request, Response } from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { cloudflareAccessGuard } from './access-guard';

// Bull Board må kun nås med et gyldigt Cloudflare Access-token for den rigtige app.

const TEAM = 'https://storvify.cloudflareaccess.com';
const AUD = 'queues-aud';

async function setup() {
  const access = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(access.publicKey)), kid: 'k1', alg: 'RS256' };
  const guard = cloudflareAccessGuard(createLocalJWKSet({ keys: [jwk] }), TEAM, AUD);
  const sign = (key: CryptoKey, audience = AUD) =>
    new SignJWT({}).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(TEAM).setAudience(audience).setExpirationTime('5m').sign(key);
  return { guard, sign, access: access.privateKey, other: other.privateKey };
}

async function run(guard: ReturnType<typeof cloudflareAccessGuard>, token?: string) {
  const req = { header: () => token } as unknown as Request;
  const res = { sendStatus: vi.fn() } as unknown as Response;
  const next = vi.fn() as NextFunction;
  await guard(req, res, next);
  return { status: vi.mocked(res.sendStatus).mock.calls[0]?.[0], passed: vi.mocked(next).mock.calls.length === 1 };
}

describe('cloudflareAccessGuard', () => {
  it('slipper kun et gyldigt token for Access-appen igennem', async () => {
    const { guard, sign, access, other } = await setup();

    expect(await run(guard)).toEqual({ status: 401, passed: false });
    expect(await run(guard, await sign(other))).toEqual({ status: 401, passed: false });
    expect(await run(guard, await sign(access, 'en-anden-app'))).toEqual({ status: 401, passed: false });
    expect(await run(guard, await sign(access))).toEqual({ status: undefined, passed: true });
  });
});
