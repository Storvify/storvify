import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Db } from '@storvify/db';
import { parseUserAgent, type DeviceSession } from '@storvify/shared';
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { authSessions as sessions } from '../db/auth-sessions';
import { DB } from '../db/db.module';

@Injectable()
export class SessionsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  // Alle aktive sessioner, nyeste først, med enheden læst ud af user-agenten.
  private async active(userId: string) {
    const lastActive = sql<string>`coalesce(${sessions.refreshedAt} at time zone 'utc', ${sessions.updatedAt}, ${sessions.createdAt})`;
    const rows = await this.db
      .select({ id: sessions.id, userAgent: sessions.userAgent, lastActiveAt: lastActive })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), or(isNull(sessions.notAfter), gt(sessions.notAfter, sql`now()`))))
      .orderBy(desc(lastActive));
    return rows.map(({ id, userAgent, lastActiveAt }) => {
      const device = parseUserAgent(userAgent);
      return { id, device, key: `${device.browser}|${device.os}|${device.kind}`, lastActiveAt };
    });
  }

  // Én række pr. enhed (browser, styresystem og type), ikke pr. login. Hvert
  // login er en session, så en enhed kan have mange. Rækken bærer den nyeste
  // sessions id, eller denne sessions, og står øverst, hvis det er denne enhed.
  async list(userId: string, currentId: string): Promise<DeviceSession[]> {
    const devices = new Map<string, DeviceSession>();
    for (const { id, device, key, lastActiveAt } of await this.active(userId)) {
      const seen = devices.get(key);
      if (seen && (seen.current || id !== currentId)) continue;
      devices.set(key, {
        id,
        current: id === currentId,
        ...device,
        lastActiveAt: new Date(seen?.lastActiveAt ?? lastActiveAt).toISOString(),
      });
    }
    return [...devices.values()].sort((a, b) => Number(b.current) - Number(a.current));
  }

  // Logger enheden ud: alle sessioner med samme enhed som id'et. Sletningen
  // fjerner også sessionernes refresh tokens, og AuthGuard afviser derefter
  // enhedens access token, selvom det ikke er udløbet.
  async signOut(userId: string, currentId: string, id: string): Promise<void> {
    const all = await this.active(userId);
    const target = all.find((session) => session.id === id);
    if (!target) throw new NotFoundException();
    const group = all.filter((session) => session.key === target.key);
    if (group.some((session) => session.id === currentId)) throw new BadRequestException();
    await this.db.delete(sessions).where(
      and(
        eq(sessions.userId, userId),
        inArray(
          sessions.id,
          group.map((session) => session.id),
        ),
      ),
    );
  }

  async signOutOthers(userId: string, currentId: string): Promise<void> {
    await this.db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, currentId)));
  }
}
