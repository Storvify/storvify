import { createHash, timingSafeEqual } from 'node:crypto';

/** Sand, hvis headeren er `Bearer <secret>`. Sammenlignes i konstant tid. */
export function hasInboundSecret(header: string | undefined, secret: string): boolean {
  const token = header?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(token), hash(secret));
}
