import { sign } from 'node:crypto';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Et kortlivet, signeret token til Googles (RS256) og Apples (ES256) api. */
export function signJwt(alg: 'RS256' | 'ES256', header: object, claims: object, key: string): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg, typ: 'JWT', ...header })}.${encode({ iat: now, exp: now + 600, ...claims })}`;
  // Infisical kan gemme linjeskift som \n.
  const pem = key.replaceAll('\\n', '\n');
  // Apple kræver signaturen som r og s efter hinanden. RSA ser bort fra det.
  const signature = sign('sha256', Buffer.from(body), { key: pem, dsaEncoding: 'ieee-p1363' });
  return `${body}.${signature.toString('base64url')}`;
}
