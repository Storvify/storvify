import { describe, expect, it } from 'vitest';
import { isProfileComplete, lifeStage, UpdateProfileSchema, visibleEmail, type Profile } from './profile';

const profile: Profile = {
  id: '00000000-0000-4000-8000-000000000000',
  locale: 'da',
  name: 'Karen',
  birthDate: '1953-03-14',
  termsAccepted: true,
  storyConsent: true,
  analyticsConsent: false,
  textSize: 'normal',
  highContrast: false,
  theme: 'system',
  onboarded: true,
  avatarUrl: null,
  closedAt: null,
};

describe('samtykker på velkomsten', () => {
  it('velkomsten kan ikke gemmes uden fluebenet for samtykke 1', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14' };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(false);
    expect(UpdateProfileSchema.safeParse({ ...input, storyConsent: true }).success).toBe(true);
  });

  it('en app med en ældre bundle kan stadig gemme velkomsten med det gamle flueben', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14', acceptTerms: true };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(true);
  });

  it('analyse-samtykket er valgfrit: velkomsten kan gemmes uden og bliver ikke krævet', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14', storyConsent: true };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(true);
    expect(isProfileComplete({ ...profile, analyticsConsent: false })).toBe(true);
  });

  it('en profil uden vilkår eller samtykke 1 sender brugeren til velkomsten', () => {
    expect(isProfileComplete({ ...profile, termsAccepted: false })).toBe(false);
    expect(isProfileComplete({ ...profile, storyConsent: false })).toBe(false);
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

it('viser aldrig Apples skjulte adresse', () => {
  expect(visibleEmail('Abc123@PrivateRelay.appleid.com')).toBeNull();
  expect(visibleEmail('karen@mail.dk')).toBe('karen@mail.dk');
});
