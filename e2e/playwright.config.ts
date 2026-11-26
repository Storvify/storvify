import { defineConfig, devices } from '@playwright/test';

// Røgtest af kerneflowene mod det lokale dev-setup (pnpm dev). Dev og prod
// deler Supabase-projekt, så testene må kun læse: ingen nye konti, bøger,
// svar eller køb, og intet der udløser AI-kald.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'da-DK',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Kører pnpm dev allerede, bruges den. Ellers startes den og lukkes bagefter.
  webServer: {
    command: 'pnpm dev',
    cwd: '..',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
