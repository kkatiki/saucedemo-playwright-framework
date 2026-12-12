import { test, expect } from '@playwright/test';
import { generateTOTP } from '../../src/utils/totpHelper.js';

test.describe('MFA / TOTP Authentication Showcase', () => {
  test('generates deterministic RFC 6238 TOTP codes for known test vectors', () => {
    // RFC 6238 Appendix B test secret (ASCII "12345678901234567890" in Base32)
    const rfcTestSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

    // RFC 6238 reference timestamp: 59 seconds -> 6-digit SHA1 result is 287082
    const codeAt59s = generateTOTP(rfcTestSecret, {
      timestampMs: 59 * 1000,
      stepSeconds: 30,
      digits: 6,
    });

    expect(codeAt59s).toBe('287082');
  });

  test('completes simulated MFA challenge flow after primary login', async ({ page }) => {
    const mockUserSecret = 'JBSWY3DPEHPK3PXP';

    // Simulate an MFA prompt page via route interception for portfolio demonstration
    await page.route('**/mfa-challenge', async (route) => {
      const expectedCode = generateTOTP(mockUserSecret);

      if (route.request().method() === 'POST') {
        const postData = route.request().postData() || '';
        const submittedCode = new URLSearchParams(postData).get('otp');

        if (submittedCode === expectedCode) {
          await route.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<html><body><h1 data-test="mfa-success">MFA Verified</h1></body></html>',
          });
          return;
        }
      }

      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `
          <html>
            <body>
              <form method="POST" action="/mfa-challenge">
                <label for="otp">Enter 6-digit code</label>
                <input id="otp" name="otp" data-test="otp-input" />
                <button type="submit" data-test="verify-mfa">Verify</button>
              </form>
            </body>
          </html>
        `,
      });
    });

    await page.goto('/mfa-challenge');
    const liveCode = generateTOTP(mockUserSecret);

    await page.getByTestId('otp-input').fill(liveCode);
    await page.getByTestId('verify-mfa').click();

    await expect(page.getByTestId('mfa-success')).toHaveText('MFA Verified');
  });
});

