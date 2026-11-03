import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import { ENV } from 'varlock/env';

type AuthedRequest = Request & { userId?: string };

/**
 * Kræver et gyldigt Supabase access token i `Authorization: Bearer`. getClaims
 * tjekker signaturen mod projektets JWKS og spørger kun Auth-serveren, hvis
 * projektet stadig bruger den gamle fælles JWT-nøgle.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new UnauthorizedException();
    const { data, error } = await this.supabase.auth.getClaims(token);
    if (error || !data) throw new UnauthorizedException();
    req.userId = data.claims.sub;
    return true;
  }
}

/** Brugerens id fra AuthGuard. */
export const UserId = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().userId!,
);
