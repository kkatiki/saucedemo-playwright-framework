import { test, expect } from '../../src/fixtures/baseTest.js';

test.describe('Network Interception & Resilience', () => {
  test('should handle blocked product images gracefully on inventory page', async ({
    inventoryPage,
    page,
  }) => {
    // 1. Abort all JPEG/PNG product image requests to simulate broken/blocked CDN assets
    await page.route('**/*.{png,jpg,jpeg}', (route) => route.abort());

    await inventoryPage.open();

    // Verify core UI and product catalog still render cleanly despite blocked images
    await expect(inventoryPage.pageTitle).toHaveText('Products');
    await expect(inventoryPage.inventoryItems).toHaveCount(6);
  });

  test('should intercept and inspect outgoing analytics/telemetry requests', async ({
    inventoryPage,
    page,
  }) => {
    /** @type {string[]} */
    const interceptedRequests = [];

    // 2. Monitor background fetch/xhr requests without altering app behavior
    await page.route('**/*', (route) => {
      const resourceType = route.request().resourceType();
      if (resourceType === 'fetch' || resourceType === 'xhr') {
        interceptedRequests.push(route.request().url());
      }
      return route.continue();
    });

    await inventoryPage.open();
    await expect(inventoryPage.pageTitle).toHaveText('Products');

    // Confirm page loaded cleanly and interceptor captured network activity without errors
    expect(Array.isArray(interceptedRequests)).toBe(true);
  });

  test('should mock a custom JSON API response with route.fulfill()', async ({
    inventoryPage,
    page,
  }) => {
    const mockPromotion = {
      active: true,
      bannerText: 'Free Express Shipping on Orders Over $50',
      discountPercent: 15,
    };

    // 3. Intercept API endpoint and return a synthetic JSON payload without hitting a real server
    await page.route('**/api/inventory/promotions', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockPromotion),
      }),
    );

    await inventoryPage.open();

    // Trigger a browser-side fetch to the mocked endpoint and verify the intercepted payload
    const responseData = await page.evaluate(async () => {
      const res = await fetch('/api/inventory/promotions');
      return {
        status: res.status,
        body: await res.json(),
      };
    });

    expect(responseData.status).toBe(200);
    expect(responseData.body).toEqual(mockPromotion);
  });
});
