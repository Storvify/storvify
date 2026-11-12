import { describe, expect, it, vi } from 'vitest';
import { appUrlFor } from './app-url';

// pnpm dev sætter APP_URL til maskinens IP. Den, der har åbnet appen på
// localhost, skal sendes tilbage til localhost, ikke til IP'en.
vi.mock('varlock/env', () => ({
  ENV: { API_URL: 'http://192.168.1.80:4000', APP_URL: 'http://192.168.1.80:5173' },
}));

describe('appUrlFor i dev', () => {
  it('sender brugeren tilbage til den lokale host, kaldet kom fra', () => {
    expect(appUrlFor('http://localhost:5173')).toBe('http://localhost:5173');
  });

  it('bruger APP_URL, når origin ikke er en lokal host', () => {
    expect(appUrlFor('https://evil.example')).toBe('http://192.168.1.80:5173');
  });
});
