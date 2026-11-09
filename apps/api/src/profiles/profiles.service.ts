import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { profiles, type Db } from '@storvify/db';
import type { Profile, UpdateDisplay, UpdateLocale, UpdateProfile } from '@storvify/shared';
import { eq, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

const columns = {
  id: profiles.id,
  locale: profiles.locale,
  name: profiles.name,
  birthDate: profiles.birthDate,
  termsAccepted: sql<boolean>`${profiles.termsAcceptedAt} is not null`,
  textSize: profiles.textSize,
  highContrast: profiles.highContrast,
};

@Injectable()
export class ProfilesService {
  constructor(@Inject(DB) private readonly db: Db) {}

  // Profilen oprettes af triggeren on_auth_user_created. Mangler den, er
  // brugeren slettet.
  async get(userId: string): Promise<Profile> {
    const [profile] = await this.db.select(columns).from(profiles).where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();
    return profile;
  }

  // Velkomsten: navn og fødselsdag, og accepten gemmes som serverens tidspunkt.
  complete(userId: string, { acceptTerms: _, ...input }: UpdateProfile): Promise<Profile> {
    return this.update(userId, { ...input, termsAcceptedAt: new Date() });
  }

  async update(
    userId: string,
    input: UpdateLocale | UpdateDisplay | (Omit<UpdateProfile, 'acceptTerms'> & { termsAcceptedAt: Date }),
  ): Promise<Profile> {
    const [profile] = await this.db
      .update(profiles)
      .set(input)
      .where(eq(profiles.id, userId))
      .returning(columns);
    if (!profile) throw new NotFoundException();
    return profile;
  }
}
