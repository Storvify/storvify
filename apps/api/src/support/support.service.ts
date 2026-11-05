import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { contactRequests, feedback, profiles, type Db } from '@storvify/db';
import type { CreateContactRequest, CreateFeedback, Locale } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { DB } from '../db/db.module';

// Feedback og henvendelser gemmes kun her. Admin læser dem senere (#54).
@Injectable()
export class SupportService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async createFeedback(userId: string, input: CreateFeedback): Promise<void> {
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
    const locale = await this.locale(userId);
    await this.db.insert(contactRequests).values({ userId, locale, ...input });
  }

  // Sproget brugeren bruger appen på, så vi kan svare på samme sprog.
  private async locale(userId: string): Promise<Locale> {
    const [profile] = await this.db.select({ locale: profiles.locale }).from(profiles).where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();
    return profile.locale;
  }
}
