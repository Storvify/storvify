import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, type Db } from '@storvify/db';
import {
  SUPPORT_RATE_LIMIT_PER_HOUR,
  type CreateContactRequest,
  type CreateFeedback,
  type Locale,
} from '@storvify/shared';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

type SupportTable = typeof feedback | typeof contactRequests;

// Feedback og henvendelser fra appen. Admin læser dem i AdminSupportService.
@Injectable()
export class SupportService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async createFeedback(userId: string, input: CreateFeedback): Promise<void> {
    await this.limit(feedback, userId);
    const locale = await this.locale(userId);
    await this.db.insert(feedback).values({
      userId,
      locale,
      rating: input.rating,
      topics: [...new Set(input.topics)],
      message: input.message || null,
      mayContact: input.mayContact,
    });
  }

  async createContactRequest(userId: string, input: CreateContactRequest): Promise<void> {
    await this.limit(contactRequests, userId);
    const locale = await this.locale(userId);
    await this.db.insert(contactRequests).values({ userId, locale, ...input });
  }

  // Højst SUPPORT_RATE_LIMIT_PER_HOUR af hver slags pr. bruger den seneste time.
  private async limit(table: SupportTable, userId: string): Promise<void> {
    const [row] = await this.db
      .select({ count: count() })
      .from(table)
      .where(and(eq(table.userId, userId), gt(table.createdAt, sql`now() - interval '1 hour'`)));
    if ((row?.count ?? 0) >= SUPPORT_RATE_LIMIT_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  // Sproget brugeren bruger appen på, så vi kan svare på samme sprog.
  private async locale(userId: string): Promise<Locale> {
    const [profile] = await this.db.select({ locale: profiles.locale }).from(profiles).where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();
    return profile.locale;
  }
}
