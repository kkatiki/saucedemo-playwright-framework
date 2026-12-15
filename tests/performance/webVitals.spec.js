import { test, expect } from '../../src/fixtures/baseTest.js';

// Scale budgets in containerized CI runners to absorb shared vCPU contention
const CI_MULTIPLIER = process.env.CI ? 1.5 : 1;

const PERFORMANCE_BUDGETS = {
  ttfbMs: Math.round(800 * CI_MULTIPLIER),
  fcpMs: Math.round(1800 * CI_MULTIPLIER),
  lcpMs: Math.round(2500 * CI_MULTIPLIER),
  domInteractiveMs: Math.round(2000 * CI_MULTIPLIER),
  throttledActionMs: Math.round(1500 * CI_MULTIPLIER),
  glitchMinDelayMs: 4000,
};

test.describe('Performance & Core Web Vitals Guardrails', () => {
  test('enforces Web Vitals budgets on authenticated inventory load', async ({
    page,
    inventoryPage,
  }) => {
    // Register LCP observer before navigation to capture the final largest paint
    await page.addInitScript(() => {
      /** @type {any} */ (window).__lcpValue = 0;
      new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        const lastEntry = entries[entries.length - 1];
        if (lastEntry) {
          /** @type {any} */ (window).__lcpValue = lastEntry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });

    await inventoryPage.open();
    await expect(inventoryPage.pageTitle).toHaveText('Products');
    await expect(inventoryPage.inventoryItems.first()).toBeVisible();

    const metrics = await page.evaluate(() => {
      const [nav] = /** @type {PerformanceNavigationTiming[]} */ (
        performance.getEntriesByType('navigation')
      );
      const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];

      return {
        ttfb: Math.round(nav.responseStart - nav.requestStart),
        domInteractive: Math.round(nav.domInteractive - nav.startTime),
        fcp: fcpEntry ? Math.round(fcpEntry.startTime) : 0,
        lcp: Math.round(/** @type {any} */ (window).__lcpValue || 0),
      };
    });

    await test.info().attach('web-vitals-metrics.json', {
      body: JSON.stringify({ ciMultiplier: CI_MULTIPLIER, budgets: PERFORMANCE_BUDGETS, metrics }, null, 2),
      contentType: 'application/json',
    });

    expect(metrics.ttfb, 'TTFB exceeded budget').toBeLessThan(PERFORMANCE_BUDGETS.ttfbMs);
    expect(metrics.fcp, 'First Contentful Paint exceeded budget').toBeLessThan(
      PERFORMANCE_BUDGETS.fcpMs
    );
    expect(metrics.lcp, 'Largest Contentful Paint exceeded budget').toBeLessThan(
      PERFORMANCE_BUDGETS.lcpMs
    );
    expect(metrics.domInteractive, 'DOM Interactive exceeded budget').toBeLessThan(
      PERFORMANCE_BUDGETS.domInteractiveMs
    );
  });

  test('maintains sorting responsiveness under 4x CPU throttling (CDP)', async ({
    context,
    page,
    inventoryPage,
  }) => {
    await inventoryPage.open();
    await expect(inventoryPage.inventoryItems.first()).toBeVisible();

    // Emulate constrained containerized CI or low-tier mobile CPU via Chrome DevTools Protocol
    const cdpSession = await context.newCDPSession(page);
    await cdpSession.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    const startTime = performance.now();
    await inventoryPage.sortBy('lohi');
    const prices = await inventoryPage.getAllItemPrices();
    const sortDurationMs = Math.round(performance.now() - startTime);

    // Restore normal CPU speed immediately after measurement
    await cdpSession.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    await test.info().attach('cpu-throttled-sort.json', {
      body: JSON.stringify(
        { cpuThrottlingRate: '4x', sortDurationMs, budgetMs: PERFORMANCE_BUDGETS.throttledActionMs },
        null,
        2
      ),
      contentType: 'application/json',
    });

    expect(prices[0]).toBeLessThanOrEqual(prices[prices.length - 1]);
    expect(
      sortDurationMs,
      'Catalog sort exceeded latency budget under 4x CPU throttling'
    ).toBeLessThan(PERFORMANCE_BUDGETS.throttledActionMs);
  });

  test.describe('Unauthenticated SLA Latency Detection', () => {
    // Isolate an unauthenticated browser context so cached storageState is untouched
    test.use({ storageState: { cookies: [], origins: [] } });

    test('detects intentional SLA latency spike for performance_glitch_user', async ({
      loginPage,
      inventoryPage,
    }) => {
      await loginPage.goto();

      const startTime = performance.now();
      await loginPage.login(
        'performance_glitch_user',
        process.env.SAUCE_PASSWORD || 'secret_sauce'
      );
      await expect(inventoryPage.pageTitle).toHaveText('Products', { timeout: 15000 });
      const loginDurationMs = Math.round(performance.now() - startTime);

      await test.info().attach('glitch-user-latency.json', {
        body: JSON.stringify({ loginDurationMs }, null, 2),
        contentType: 'application/json',
      });

      // SauceDemo's performance_glitch_user intentionally injects a ~5000ms delay
      expect(
        loginDurationMs,
        'Expected performance_glitch_user to exceed normal responsiveness threshold'
      ).toBeGreaterThan(PERFORMANCE_BUDGETS.glitchMinDelayMs);
    });
  });
});
