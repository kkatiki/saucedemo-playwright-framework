import { test, expect } from '../../src/fixtures/baseTest.js';

test.describe('Isolated Browser Contexts & Nested Shadow DOM', () => {
  test('pierces nested open Shadow DOM trees automatically', async ({ page }) => {
    // Inject a self-contained nested Web Component (outer-card -> inner-badge)
    await page.setContent(`
      <div id="app"></div>
      <script>
        class InnerBadge extends HTMLElement {
          constructor() {
            super();
            const shadow = this.attachShadow({ mode: 'open' });
            shadow.innerHTML = '<button data-test="shadow-action">Add Shadow Item</button>';
          }
        }
        customElements.define('inner-badge', InnerBadge);

        class OuterCard extends HTMLElement {
          constructor() {
            super();
            const shadow = this.attachShadow({ mode: 'open' });
            shadow.innerHTML = \`
              <section class="card">
                <h2 data-test="shadow-title">Custom Web Component</h2>
                <inner-badge></inner-badge>
              </section>
            \`;
          }
        }
        customElements.define('outer-card', OuterCard);

        document.getElementById('app').innerHTML = '<outer-card></outer-card>';
      </script>
    `);

    // Playwright locators pierce multiple shadow boundaries natively without '>>>'
    await expect(page.getByTestId('shadow-title')).toHaveText('Custom Web Component');

    const shadowButton = page.getByTestId('shadow-action');
    await expect(shadowButton).toBeEnabled();
    await shadowButton.click();
  });

  test('isolates cart state across independent nested browser contexts', async ({
    browser,
    inventoryPage,
  }) => {
    // Context 1: Uses the default authenticated inventoryPage fixture
    await inventoryPage.open();
    await inventoryPage.addItemByName('Sauce Labs Backpack');
    await expect(inventoryPage.cartBadge).toHaveText('1');

    // Context 2: Spins up a completely isolated session with its own storageState
    const secondContext = await browser.newContext({
      storageState: 'playwright/.auth/user.json',
    });
    const secondPage = await secondContext.newPage();

    await secondPage.goto('/inventory.html');
    await secondPage.evaluate(() => localStorage.removeItem('cart-contents'));
    await secondPage.reload();

    // Verify Context 2 has an empty cart while Context 1 retains its item
    await expect(secondPage.getByTestId('shopping-cart-badge')).toBeHidden();
    await expect(inventoryPage.cartBadge).toHaveText('1');

    await secondContext.close();
  });
});
