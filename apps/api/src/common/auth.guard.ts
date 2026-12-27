import {
  createParamDecorator,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { profiles, type Db } from '@storvify/db';
import { StaffRoleSchema } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { and, eq, gt, isNull, or, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { ENV } from 'varlock/env';
import { authSessions } from '../db/auth-sessions';
import { DB } from '../db/db.module';

type AuthedRequest = Request & { userId?: string; email?: string; sessionId?: string; role?: unknown };

const ALLOW_CLOSED = 'allow-closed-account';

/** Ruten kan bruges, selvom kontoen er lukket (docs/DOMAIN.md, "Sletning af konto"). */
export const AllowClosedAccount = () => SetMetadata(ALLOW_CLOSED, true);

/**
 * Kræver et gyldigt Supabase access token i `Authorization: Bearer`. getClaims
 * tjekker signaturen mod projektets JWKS og spørger kun Auth-serveren, hvis
 * projektet stadig bruger den gamle fælles JWT-nøgle.
 *
 * Tokenets session skal også stadig findes i auth.sessions. Ellers ville en
 * enhed, der er logget ud fra Indstillinger, virke til tokenet udløber.
 *
 * En lukket konto får 403, undtagen på ruter med `AllowClosedAccount`.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new UnauthorizedException();
    const { data, error } = await this.supabase.auth.getClaims(token);
    if (error || !data) throw new UnauthorizedException();
    const [session] = await this.db
      .select({ id: authSessions.id, closedAt: profiles.closedAt })
      .from(authSessions)
      .leftJoin(profiles, eq(profiles.id, authSessions.userId))
      .where(
        and(
          eq(authSessions.id, data.claims.session_id),
          eq(authSessions.userId, data.claims.sub),
          or(isNull(authSessions.notAfter), gt(authSessions.notAfter, sql`now()`)),
        ),
      );
    if (!session) throw new UnauthorizedException();
    const allowClosed = this.reflector.getAllAndOverride<boolean>(ALLOW_CLOSED, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (session.closedAt && !allowClosed) throw new ForbiddenException('account_closed');
    req.userId = data.claims.sub;
    req.email = data.claims.email || undefined;
    req.sessionId = data.claims.session_id;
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

/** Brugerens mail fra access tokenet, hvis kontoen har en. */
export const UserEmail = createParamDecorator(
  (_: unknown, context: ExecutionContext): string | undefined =>
    context.switchToHttp().getRequest<AuthedRequest>().email,
);

/** Id på den session i auth.sessions, som access tokenet hører til. */
export const SessionId = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().sessionId!,
);

/** Rollen i app_metadata.role fra access tokenet (StaffRole for os, ellers intet). */
export const UserRole = createParamDecorator(
  (_: unknown, context: ExecutionContext): unknown => context.switchToHttp().getRequest<AuthedRequest>().role,
);
