import type { NextFunction, Request, Response } from 'express';
import { jwtVerify, type JWTVerifyGetKey } from 'jose';

/**
 * Express-middleware, der kun slipper en request igennem med et gyldigt
 * Cloudflare Access-token (headeren `Cf-Access-Jwt-Assertion`). Access sætter
 * headeren, når man er logget ind i Access-appen for stien. Uden tjekket kunne
 * en request, der går uden om Cloudflare, nå siden.
 */
export function cloudflareAccessGuard(keys: JWTVerifyGetKey, teamDomain: string, audience: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = req.header('cf-access-jwt-assertion');
    if (!token) return void res.sendStatus(401);
    try {
      await jwtVerify(token, keys, { issuer: teamDomain, audience });
    } catch {
      return void res.sendStatus(401);
    }
    next();
  };
}
