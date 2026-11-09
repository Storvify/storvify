import { describe, expect, it } from 'vitest';
import { isProfileComplete, UpdateProfileSchema, type Profile } from './profile';

const profile: Profile = {
  id: '00000000-0000-4000-8000-000000000000',
  locale: 'da',
  name: 'Karen',
  birthDate: '1953-03-14',
  termsAccepted: true,
  textSize: 'normal',
  highContrast: false,
};

describe('vilkår på velkomsten', () => {
  it('velkomsten kan ikke gemmes uden flueben ved vilkårene', () => {
    const input = { name: 'Karen', birthDate: '1953-03-14' };
    expect(UpdateProfileSchema.safeParse(input).success).toBe(false);
    expect(UpdateProfileSchema.safeParse({ ...input, acceptTerms: true }).success).toBe(true);
  });

  it('en profil uden accepterede vilkår sender brugeren til velkomsten', () => {
    expect(isProfileComplete({ ...profile, termsAccepted: false })).toBe(false);
    expect(isProfileComplete(profile)).toBe(true);
  });
});
