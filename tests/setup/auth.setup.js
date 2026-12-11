import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../../src/pages/LoginPage.js';

const AUTH_FILE = 'playwright/.auth/user.json';

setup('authenticate as standard user', async ({ page }) => {
  const loginPage = new LoginPage(page);

  // Pull credentials safely from .env (with fallback for local runs)
  const username = process.env.SAUCE_USERNAME || 'standard_user';
  const password = process.env.SAUCE_PASSWORD || 'secret_sauce';

  // 1. Navigate and log in using the Page Object
  await loginPage.goto();
  await loginPage.login(username, password);

  // 2. Verify login succeeded before saving the session
  await expect(page).toHaveURL(/.*inventory\.html/);

  // 3. Save cookies and localStorage to disk for all other tests to reuse
  await page.context().storageState({ path: AUTH_FILE });
});