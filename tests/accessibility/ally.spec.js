import { test, expect } from '../../src/fixtures/baseTest.js';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility Compliance (WCAG 2.1 AA)', () => {
  test('should have no critical or serious WCAG 2.1 AA violations on Inventory page', async ({
    inventoryPage,
    page,
  }) => {
    await inventoryPage.open();
    await expect(inventoryPage.pageTitle).toHaveText('Products');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const criticalOrSeriousViolations = accessibilityScanResults.violations.filter(
      (violation) => violation.impact === 'critical' || violation.impact === 'serious',
    );

    expect(criticalOrSeriousViolations).toEqual([]);
  });
});
