import { describe, expect, it } from 'vitest';
import { isProfileComplete, lifeStage, UpdateProfileSchema, type Profile } from './profile';

const profile: Profile = {
  id: '00000000-0000-4000-8000-000000000000',
  locale: 'da',
  name: 'Karen',
  birthDate: '1953-03-14',
  termsAccepted: true,
  analyticsConsent: false,
  textSize: 'normal',
  highContrast: false,
  theme: 'system',
  onboarded: true,
  avatarUrl: null,
};

describe('vilkår på velkomsten', () => {
  it('velkomsten kan ikke gemmes uden flueben ved vilkårene', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14' };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(false);
    expect(UpdateProfileSchema.safeParse({ ...input, acceptTerms: true }).success).toBe(true);
  });

  it('analyse-samtykket er valgfrit: velkomsten kan gemmes uden og bliver ikke krævet', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14', acceptTerms: true };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(true);
    expect(isProfileComplete({ ...profile, analyticsConsent: false })).toBe(true);
  });

  it('en profil uden accepterede vilkår sender brugeren til velkomsten', () => {
    expect(isProfileComplete({ ...profile, termsAccepted: false })).toBe(false);
    expect(isProfileComplete(profile)).toBe(true);
  });
});

describe('livsfase', () => {
  it('skifter på 30- og 65-årsdagen', () => {
    const today = new Date('2026-11-11T12:00:00Z');
    expect(lifeStage('1996-11-12', today)).toBe('young');
    expect(lifeStage('1996-11-11', today)).toBe('middle');
    expect(lifeStage('1961-11-12', today)).toBe('middle');
    expect(lifeStage('1961-11-11', today)).toBe('senior');
  });
});
