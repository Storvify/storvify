import {
  createParamDecorator,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { StaffRoleSchema } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import { ENV } from 'varlock/env';

type AuthedRequest = Request & { userId?: string; role?: unknown };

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
    req.role = data.claims.app_metadata?.role;
    return true;
  }
}

/**
 * Kræver en StaffRole i app_metadata.role. Bruges efter AuthGuard:
 * `@UseGuards(AuthGuard, StaffGuard)`.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!StaffRoleSchema.safeParse(req.role).success) throw new ForbiddenException();
    return true;
  }
}

/** Brugerens id fra AuthGuard. */
export const UserId = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().userId!,
);
