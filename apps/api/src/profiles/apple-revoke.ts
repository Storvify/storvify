import { sign } from 'node:crypto';
import { ENV } from 'varlock/env';

// Koden kommer fra iPhone-appen, så klienten er appens bundle id.
const CLIENT_ID = 'com.storvify.app';
const TIMEOUT_MS = 10_000;

function clientSecret(): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const header = part({ alg: 'ES256', kid: ENV.APPLE_SIGNIN_KEY_ID });
  const claims = part({
    iss: ENV.APPLE_TEAM_ID,
    iat: now,
    exp: now + 300,
    aud: 'https://appleid.apple.com',
    sub: CLIENT_ID,
  });
  const body = `${header}.${claims}`;
  const signature = sign('sha256', Buffer.from(body), { key: ENV.APPLE_SIGNIN_PRIVATE_KEY, dsaEncoding: 'ieee-p1363' });
  return `${body}.${signature.toString('base64url')}`;
}

/** Trækker "Log ind med Apple" tilbage med engangskoden fra appen. Kaster, hvis Apple siger nej. */
export async function revokeApple(code: string): Promise<void> {
  const client = { client_id: CLIENT_ID, client_secret: clientSecret() };
  const post = async (path: string, fields: Record<string, string>) => {
    const response = await fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      body: new URLSearchParams({ ...client, ...fields }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Apple ${path} ${response.status}`);
    return response;
  };
  const token = await post('token', { grant_type: 'authorization_code', code });
  const { refresh_token } = (await token.json()) as { refresh_token: string };
  await post('revoke', { token: refresh_token, token_type_hint: 'refresh_token' });
}
