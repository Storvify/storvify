import { expect, test } from '@playwright/test';
import da from '../../packages/shared/src/i18n/app.da.json' with { type: 'json' };

// Testkontoen fra Infisical (E2E_EMAIL, E2E_PASSWORD). Den har udfyldt profil,
// så login lander på overblikket og ikke på /welcome.
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-email').fill(process.env.E2E_EMAIL!);
  await page.locator('#login-password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: da['login.submit'], exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('login lander på overblikket', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toContainText(da['library.greetingNoName']);
});
