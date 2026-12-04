import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { profiles, type Db } from '@storvify/db';
import {
  ANALYTICS_CONSENT_VERSION,
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  AVATAR_URL_SECONDS,
  STORY_CONSENT_VERSION,
  type MyCredit,
  type Profile,
  type UpdateAnalyticsConsent,
  type UpdateLocale,
  type UpdateProfile,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ENV } from 'varlock/env';
import { creditBalances } from '../credits/credits';
import { DB } from '../db/db.module';

const columns = {
  id: profiles.id,
  locale: profiles.locale,
  name: profiles.name,
  birthDate: profiles.birthDate,
  termsAccepted: sql<boolean>`${profiles.termsAcceptedAt} is not null`,
  storyConsent: sql<boolean>`${profiles.storyConsentAt} is not null`,
  analyticsConsent: sql<boolean>`${profiles.analyticsConsentAt} is not null`,
  textSize: profiles.textSize,
  highContrast: profiles.highContrast,
  theme: profiles.theme,
  onboarded: sql<boolean>`${profiles.onboardedAt} is not null`,
  avatarPath: profiles.avatarPath,
};

type ProfileRow = Omit<Profile, 'avatarUrl'> & { avatarPath: string | null };

@Injectable()
export class ProfilesService {
  private readonly logger = new Logger(ProfilesService.name);
  private readonly supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  private readonly avatars = this.supabase.storage.from(AVATAR_BUCKET);

  constructor(@Inject(DB) private readonly db: Db) {}

  // Kreditten, som den står nu. Gaver, der mangler kredit, får den først ved
  // smagsprøven og købet (docs/DOMAIN.md, "Kredit").
  async credit(userId: string): Promise<MyCredit> {
    return (await creditBalances(this.db, [userId])).get(userId) ?? [];
  }

  // Profilen oprettes af triggeren on_auth_user_created. Mangler den, er
  // brugeren slettet.
  async get(userId: string): Promise<Profile> {
    const [row] = await this.db.select(columns).from(profiles).where(eq(profiles.id, userId));
    if (!row) throw new NotFoundException();
    return this.toProfile(row);
  }

  // Velkomsten: navn og fødselsdag. Vilkårene og samtykke 1 gemmes som
  // serverens tidspunkt. Samtykke 1 kun, hvis fluebenet er sat: en ældre app
  // sender kun acceptTerms (se UpdateProfileSchema).
  // Analyse-samtykket gemmes kun, hvis brugeren har sat fluebenet.
  complete(userId: string, { name, birthDate, storyConsent, analyticsConsent }: UpdateProfile): Promise<Profile> {
    const now = new Date();
    return this.update(userId, {
      name,
      birthDate,
      termsAcceptedAt: now,
      ...(storyConsent && { storyConsentAt: now, storyConsentVersion: STORY_CONSENT_VERSION }),
      ...(analyticsConsent && analyticsConsentColumns(true)),
    });
  }

  // Sproget står også i kontoens user_metadata, fordi Supabases mailskabeloner
  // (fx "Reset password") kun kan læse det dér ({{ .Data.locale }}). Profilen er
  // sandheden; fejler kopien, logges det, og mailen kommer på det gamle sprog.
  async updateLocale(userId: string, { locale }: UpdateLocale): Promise<Profile> {
    const profile = await this.update(userId, { locale });
    const { error } = await this.supabase.auth.admin.updateUserById(userId, { user_metadata: { locale } });
    if (error) this.logger.error(`Could not copy the locale to user_metadata for ${userId}: ${error.message}`);
    return profile;
  }

  // Fra indstillinger. Et nej sletter tidspunkt og version.
  updateAnalyticsConsent(userId: string, { consent }: UpdateAnalyticsConsent): Promise<Profile> {
    return this.update(userId, analyticsConsentColumns(consent));
  }

  // Onboardingen i dashboardet er gennemført eller sprunget over.
  completeOnboarding(userId: string): Promise<Profile> {
    return this.update(userId, { onboardedAt: new Date() });
  }

  // Et nyt billede får en ny sti, så en gammel signeret URL i appens cache
  // aldrig viser det forkerte. Det gamle slettes, når det nye er gemt.
  async setAvatar(userId: string, mimeType: string, file: Buffer): Promise<Profile> {
    if (mimeType !== 'image/jpeg') throw new UnsupportedMediaTypeException();
    if (file.length === 0) throw new BadRequestException('Empty file');
    if (file.length > AVATAR_MAX_BYTES) throw new PayloadTooLargeException();
    const previous = await this.avatarPath(userId);
    const path = `${userId}/${randomUUID()}.jpg`;
    const { error } = await this.avatars.upload(path, file, { contentType: mimeType });
    if (error) throw new Error(`Avatar upload failed for ${userId}: ${error.message}`);
    const profile = await this.update(userId, { avatarPath: path });
    if (previous) await this.removeFile(previous);
    return profile;
  }

  async removeAvatar(userId: string): Promise<Profile> {
    const previous = await this.avatarPath(userId);
    const profile = await this.update(userId, { avatarPath: null });
    if (previous) await this.removeFile(previous);
    return profile;
  }

  async update(userId: string, input: Partial<typeof profiles.$inferInsert>): Promise<Profile> {
    const [row] = await this.db
      .update(profiles)
      .set(input)
      .where(eq(profiles.id, userId))
      .returning(columns);
    if (!row) throw new NotFoundException();
    return this.toProfile(row);
  }

  private async avatarPath(userId: string): Promise<string | null> {
    const [row] = await this.db.select({ path: profiles.avatarPath }).from(profiles).where(eq(profiles.id, userId));
    if (!row) throw new NotFoundException();
    return row.path;
  }

  // En fil, der ikke kunne slettes, er kun spild af plads; brugeren ser den ikke.
  private async removeFile(path: string): Promise<void> {
    const { error } = await this.avatars.remove([path]);
    if (error) this.logger.error(`Could not remove the old avatar ${path}: ${error.message}`);
  }

  private async toProfile({ avatarPath, ...row }: ProfileRow): Promise<Profile> {
    if (!avatarPath) return { ...row, avatarUrl: null };
    const { data, error } = await this.avatars.createSignedUrl(avatarPath, AVATAR_URL_SECONDS);
    if (error) this.logger.error(`Could not sign the avatar for ${row.id}: ${error.message}`);
    return { ...row, avatarUrl: data?.signedUrl ?? null };
  }
}

function analyticsConsentColumns(consent: boolean) {
  return consent
    ? { analyticsConsentAt: new Date(), analyticsConsentVersion: ANALYTICS_CONSENT_VERSION }
    : { analyticsConsentAt: null, analyticsConsentVersion: null };
}
