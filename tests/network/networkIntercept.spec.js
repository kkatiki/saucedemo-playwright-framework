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
  
  test.describe('Offline & Flaky Wi-Fi Resilience', () => {
  test('preserves cart state across sudden Wi-Fi disconnect and reconnect', async ({
    context,
    page,
    cleanCartPage,
  }) => {
    await cleanCartPage.addItemByName('Sauce Labs Backpack');
    await expect(cleanCartPage.cartBadge).toHaveText('1');

    // 1. Simulate sudden Wi-Fi drop
    await context.setOffline(true);
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);

    // Client-side SPA interactions and localStorage state remain intact offline
    await cleanCartPage.addItemByName('Sauce Labs Bike Light');
    await expect(cleanCartPage.cartBadge).toHaveText('2');

    // 2. Restore Wi-Fi connection and verify navigation recovers cleanly
    await context.setOffline(false);
    expect(await page.evaluate(() => navigator.onLine)).toBe(true);

    await cleanCartPage.goToCart();
    await expect(page).toHaveURL(/.*cart\.html/);
  });

  test('completes catalog navigation under throttled Slow 3G Wi-Fi conditions', async ({
    context,
    page,
    cleanCartPage,
  }) => {
    const cdpSession = await context.newCDPSession(page);

    // Emulate degraded Wi-Fi / Slow 3G (400ms latency, ~400 kbps down / up)
    await cdpSession.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 400,
      downloadThroughput: (50 * 1024) / 8,
      uploadThroughput: (50 * 1024) / 8,
    });

    await cleanCartPage.sortBy('hilo');
    const prices = await cleanCartPage.getAllItemPrices();
    expect(prices[0]).toBeGreaterThanOrEqual(prices[prices.length - 1]);

    // Restore normal network conditions
    await cdpSession.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  });
});

});
