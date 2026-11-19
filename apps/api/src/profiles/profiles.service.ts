import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { profiles, type Db } from '@storvify/db';
import {
  ANALYTICS_CONSENT_VERSION,
  type Profile,
  type UpdateAnalyticsConsent,
  type UpdateDisplay,
  type UpdateLocale,
  type UpdateProfile,
} from '@storvify/shared';
import { eq, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

const columns = {
  id: profiles.id,
  locale: profiles.locale,
  name: profiles.name,
  birthDate: profiles.birthDate,
  termsAccepted: sql<boolean>`${profiles.termsAcceptedAt} is not null`,
  analyticsConsent: sql<boolean>`${profiles.analyticsConsentAt} is not null`,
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
  // Analyse-samtykket gemmes kun, hvis brugeren har sat fluebenet.
  complete(userId: string, { name, birthDate, analyticsConsent }: UpdateProfile): Promise<Profile> {
    return this.update(userId, {
      name,
      birthDate,
      termsAcceptedAt: new Date(),
      ...(analyticsConsent && analyticsConsentColumns(true)),
    });
  }

  // Fra indstillinger. Et nej sletter tidspunkt og version.
  updateAnalyticsConsent(userId: string, { consent }: UpdateAnalyticsConsent): Promise<Profile> {
    return this.update(userId, analyticsConsentColumns(consent));
  }

  async update(userId: string, input: Partial<typeof profiles.$inferInsert>): Promise<Profile> {
    const [profile] = await this.db
      .update(profiles)
      .set(input)
      .where(eq(profiles.id, userId))
      .returning(columns);
    if (!profile) throw new NotFoundException();
    return profile;
  }
}

function analyticsConsentColumns(consent: boolean) {
  return consent
    ? { analyticsConsentAt: new Date(), analyticsConsentVersion: ANALYTICS_CONSENT_VERSION }
    : { analyticsConsentAt: null, analyticsConsentVersion: null };
}
