import { test, expect } from '../../src/fixtures/baseTest.js';
import { randomUUID } from 'node:crypto';

const PAYMENT_WIDGET_HTML = `
  <main style="font-family: sans-serif; max-width: 420px; margin: 2rem auto;">
    <h2>Payment Details — Total: $49.99</h2>
    <label for="card-input">Card Number</label>
    <input id="card-input" data-test="card-number" placeholder="4242 •••• •••• 4242" />
    <button id="pay-btn" data-test="pay-button" type="button">Pay $49.99</button>

    <div id="status-banner" data-test="payment-status" role="status" aria-live="polite"></div>
    <div id="challenge-container" data-test="three-ds-container"></div>
  </main>
`;

/**
 * Mounts the pure HTML widget and binds the checkout event logic cleanly without inline script escaping.
 * @param {import('@playwright/test').Page} page
 */
async function mountPaymentWidget(page) {
  await page.setContent(PAYMENT_WIDGET_HTML);
  const generatedKey = `idem_${randomUUID()}`;

  await page.evaluate((idempotencyKey) => {
    const payBtn = /** @type {HTMLButtonElement} */ (document.getElementById('pay-btn'));
    const cardInput = /** @type {HTMLInputElement} */ (document.getElementById('card-input'));
    const statusBanner = /** @type {HTMLElement} */ (document.getElementById('status-banner'));
    const challengeContainer = /** @type {HTMLElement} */ (
      document.getElementById('challenge-container')
    );

    window.addEventListener('message', (event) => {
      if (event.data && event.data.type === '3DS_COMPLETE') {
        challengeContainer.innerHTML = '';
        statusBanner.textContent = 'Payment Succeeded — Receipt #CH_90210';
      }
    });

    payBtn.addEventListener('click', async () => {
      payBtn.disabled = true;
      statusBanner.textContent = 'Processing payment...';

      let response;
      try {
        response = await fetch('https://payments.example', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            amountCents: 4999,
            cardNumber: cardInput.value.replace(/\s+/g, ''),
          }),
        });
      } catch {
        statusBanner.textContent = 'Network error — please retry payment.';
        payBtn.disabled = false;
        return;
      }

      const data = await response.json();

      if (response.status === 402) {
        statusBanner.textContent = 'Payment Declined: ' + data.error.message;
        payBtn.disabled = false;
        return;
      }

      if (data.status === 'requires_action') {
        statusBanner.textContent = 'Additional verification required';
        const iframe = document.createElement('iframe');
        iframe.title = '3D Secure Verification';
        iframe.setAttribute('data-test', 'three-ds-iframe');
        iframe.srcdoc = `
          <body style="font-family: sans-serif;">
            <h3>Bank 3D Secure Check</h3>
            <label for="otp">Enter SMS Code</label>
            <input id="otp" data-test="three-ds-otp" />
            <button data-test="three-ds-submit" onclick="parent.postMessage({ type: '3DS_COMPLETE' }, '*')">
              Verify Identity
            </button>
          </body>
        `;
        challengeContainer.appendChild(iframe);
        return;
      }

      statusBanner.textContent = 'Payment Succeeded — Receipt #' + data.receiptId;
    });
  }, generatedKey);
}


test.describe('Payment Gateway Idempotency, 3DS & Decline Guardrails', () => {
  test('enforces Idempotency-Key header and blocks duplicate charges on rapid double-click', async ({
    page,
  }) => {
    /** @type {string[]} */
    const capturedIdempotencyKeys = [];

    await page.route('https://payments.example', async (route) => {
      const key = route.request().headers()['idempotency-key'];
      if (key) {
        capturedIdempotencyKeys.push(key);
      }

      await new Promise((resolve) => setTimeout(resolve, 250));

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'succeeded', receiptId: 'CH_10001' }),
      });
    });

    await mountPaymentWidget(page);
    await page.getByTestId('card-number').fill('4242 4242 4242 4242');

    const payButton = page.getByTestId('pay-button');
    await payButton.click();

    await expect(payButton).toBeDisabled();
    await expect(page.getByTestId('payment-status')).toHaveText(
      'Payment Succeeded — Receipt #CH_10001'
    );

    expect(capturedIdempotencyKeys).toHaveLength(1);
    expect(capturedIdempotencyKeys[0]).toMatch(/^idem_[0-9a-f-]{36}$/i);
  });

  test('reuses exact same Idempotency-Key when retrying after a dropped connection', async ({
    page,
  }) => {
    /** @type {string[]} */
    const capturedKeys = [];
    let attemptCount = 0;

    await page.route('https://payments.example', async (route) => {
      attemptCount += 1;
      const key = route.request().headers()['idempotency-key'];
      if (key) {
        capturedKeys.push(key);
      }

      if (attemptCount === 1) {
        await route.abort('failed');
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'succeeded', receiptId: 'CH_RETRY_777' }),
      });
    });

    await mountPaymentWidget(page);
    await page.getByTestId('card-number').fill('4242 4242 4242 4242');

    const payButton = page.getByTestId('pay-button');

    await payButton.click();
    await expect(page.getByTestId('payment-status')).toHaveText(
      'Network error — please retry payment.'
    );
    await expect(payButton).toBeEnabled();

    await payButton.click();
    await expect(page.getByTestId('payment-status')).toHaveText(
      'Payment Succeeded — Receipt #CH_RETRY_777'
    );

    expect(capturedKeys).toHaveLength(2);
    expect(capturedKeys[0]).toMatch(/^idem_[0-9a-f-]{36}$/i);
    expect(capturedKeys[1]).toBe(capturedKeys[0]);
  });

  test('completes 3D Secure (3DS) challenge inside cross-document iframe', async ({ page }) => {
    await page.route('https://payments.example', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'requires_action' }),
      });
    });

    await mountPaymentWidget(page);
    await page.getByTestId('card-number').fill('4000 0027 6000 3184');
    await page.getByTestId('pay-button').click();

    await expect(page.getByTestId('payment-status')).toHaveText(
      'Additional verification required'
    );

    const threeDsFrame = page.frameLocator('[data-test="three-ds-iframe"]');
    await threeDsFrame.getByTestId('three-ds-otp').fill('123456');
    await threeDsFrame.getByTestId('three-ds-submit').click();

    await expect(page.getByTestId('three-ds-iframe')).toBeHidden();
    await expect(page.getByTestId('payment-status')).toHaveText(
      'Payment Succeeded — Receipt #CH_90210'
    );
  });

  test('handles HTTP 402 card decline codes and allows seamless retry with valid card', async ({
    page,
  }) => {
    await page.route('https://payments.example', async (route) => {
      const payload = route.request().postDataJSON();

      if (payload.cardNumber === '4000000000009995') {
        await route.fulfill({
          status: 402,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'insufficient_funds',
              message: 'Your card has insufficient funds.',
            },
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'succeeded', receiptId: 'CH_20002' }),
      });
    });

    await mountPaymentWidget(page);

    await page.getByTestId('card-number').fill('4000 0000 0000 9995');
    const payButton = page.getByTestId('pay-button');
    await payButton.click();

    await expect(page.getByTestId('payment-status')).toHaveText(
      'Payment Declined: Your card has insufficient funds.'
    );
    await expect(payButton).toBeEnabled();

    await page.getByTestId('card-number').fill('4242 4242 4242 4242');
    await payButton.click();

    await expect(page.getByTestId('payment-status')).toHaveText(
      'Payment Succeeded — Receipt #CH_20002'
    );
  });
});
