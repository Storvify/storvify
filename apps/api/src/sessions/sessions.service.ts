import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Db } from '@storvify/db';
import { parseUserAgent, type DeviceSession } from '@storvify/shared';
import { and, desc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { authSessions as sessions } from '../db/auth-sessions';
import { DB } from '../db/db.module';

@Injectable()
export class SessionsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(userId: string, currentId: string): Promise<DeviceSession[]> {
    const lastActive = sql<string>`coalesce(${sessions.refreshedAt} at time zone 'utc', ${sessions.updatedAt}, ${sessions.createdAt})`;
    const rows = await this.db
      .select({ id: sessions.id, userAgent: sessions.userAgent, lastActiveAt: lastActive })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), or(isNull(sessions.notAfter), gt(sessions.notAfter, sql`now()`))))
      .orderBy(desc(lastActive));

    // Denne enhed står øverst.
    return rows
      .map(({ id, userAgent, lastActiveAt }) => ({
        id,
        current: id === currentId,
        ...parseUserAgent(userAgent),
        lastActiveAt: new Date(lastActiveAt).toISOString(),
      }))
      .sort((a, b) => Number(b.current) - Number(a.current));
  }

  // Sletningen fjerner også sessionens refresh tokens. AuthGuard afviser
  // derefter enhedens access token, selvom det ikke er udløbet.
  async signOut(userId: string, currentId: string, id: string): Promise<void> {
    if (id === currentId) throw new BadRequestException();
    const deleted = await this.db
      .delete(sessions)
      .where(and(eq(sessions.id, id), eq(sessions.userId, userId)))
      .returning({ id: sessions.id });
    if (deleted.length === 0) throw new NotFoundException();
  }

  async signOutOthers(userId: string, currentId: string): Promise<void> {
    await this.db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, currentId)));
  }
}
