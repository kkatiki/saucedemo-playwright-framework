import { BasePage } from './BasePage.js';

export class InventoryPage extends BasePage {
  constructor(page) {
    super(page);
    this.pageTitle = page.getByTestId('title');
    this.sortDropdown = page.getByTestId('product-sort-container');
    this.inventoryItems = page.getByTestId('inventory-item');
    this.itemNames = page.getByTestId('inventory-item-name');
    this.itemPrices = page.getByTestId('inventory-item-price');
    this.cartLink = page.getByTestId('shopping-cart-link');
    this.cartBadge = page.getByTestId('shopping-cart-badge');
  }

  async open() {
    await this.navigate('/inventory.html');
  }

  /**
   * Adds an item to the cart by matching its exact display name
   * @param {string} productName - e.g., 'Sauce Labs Backpack'
   */
  async addItemByName(productName) {
    const itemContainer = this.inventoryItems.filter({ hasText: productName });
    await itemContainer.locator('button', { hasText: 'Add to cart' }).click();
  }

  async removeItemByName(productName) {
    const itemContainer = this.inventoryItems.filter({ hasText: productName });
    await itemContainer.locator('button', { hasText: 'Remove' }).click();
  }

  /**
   * @param {'az' | 'za' | 'lohi' | 'hilo'} sortOption
   */
  async sortBy(sortOption) {
    await this.sortDropdown.selectOption(sortOption);
  }

  async getAllItemNames() {
    return await this.itemNames.allTextContents();
  }

  async getAllItemPrices() {
    const priceTexts = await this.itemPrices.allTextContents();
    return priceTexts.map((price) => parseFloat(price.replace('$', '')));
  }

  async goToCart() {
    await this.cartLink.click();
    await this.waitForUrl(/.*cart\.html/);
  }
}