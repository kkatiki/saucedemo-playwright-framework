import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';
import { InventoryPage } from '../pages/InventoryPage.js';
import { CartPage } from '../pages/CartPage.js';
import { CheckoutPage } from '../pages/CheckoutPage.js';
import { ShoppingFlow } from '../flows/ShoppingFlow.js';

export const test = base.extend({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  inventoryPage: async ({ page }, use) => {
    await use(new InventoryPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },
  shoppingFlow: async ({ inventoryPage, cartPage, checkoutPage }, use) => {
    await use(new ShoppingFlow(inventoryPage, cartPage, checkoutPage));
  },
  cleanCartPage: async ({ page, inventoryPage }, use) => {
    // 1. SETUP: Navigate to inventory, clear any stale cart-contents, and reload cleanly
    await inventoryPage.open();
    await page.evaluate(() => localStorage.removeItem('cart-contents'));
    await page.reload();

    // 2. EXECUTION: Run the test with a guaranteed empty cart
    await use(inventoryPage);

    // 3. TEARDOWN: Clear cart-contents so nothing leaks out
    await page.evaluate(() => localStorage.removeItem('cart-contents'));
  },
  
});

export { expect };
