import { expect, test } from '@playwright/test';
import da from '../../packages/shared/src/i18n/app.da.json' with { type: 'json' };

test('landingen viser forsiden', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('uden login sendes man til login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: da['login.title'] })).toBeVisible();
});

test('forkert adgangskode giver en fejl', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-email').fill('findes-ikke@storvify.test');
  await page.locator('#login-password').fill('forkert-adgangskode');
  await page.getByRole('button', { name: da['login.submit'], exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(da['login.errorCredentials']);
});

// Koden har det rigtige format, men findes ikke, så api'en svarer 404.
test('en ukendt gavekode afvises', async ({ page }) => {
  await page.goto('/gifts/redeem');
  await page.locator('#gift-code').fill('ZZZZ-ZZZZ-ZZZZ');
  await page.getByRole('button', { name: da['giftCode.submit'] }).click();
  await expect(page.getByText(da['giftRedeem.unknown'])).toBeVisible();
});
