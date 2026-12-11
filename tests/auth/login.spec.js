import { test, expect } from '../../src/fixtures/baseTest.js';

test.describe('Authentication & Access Control', () => {
  test('should show error for locked_out_user', async ({ loginPage }) => {
    await loginPage.goto()
    await loginPage.login('locked_out_user', process.env.SAUCE_PASSWORD || 'secret_sauce');

    await expect(loginPage.errorMessage).toContainText(
      'Sorry, this user has been locked out.'
    );
  });

  test('should show error for invalid credentials', async ({ loginPage }) => {
    await loginPage.goto()
    await loginPage.login('invalid_user', 'wrong_password');

    await expect(loginPage.errorMessage).toContainText(
      'Username and password do not match any user in this service'
    );
  });

  test('should block unauthenticated access to inventory page', async ({ page, loginPage }) => {
    await page.goto('/inventory.html');

    await expect(loginPage.errorMessage).toContainText(
      "You can only access '/inventory.html' when you are logged in."
    );
  });
});