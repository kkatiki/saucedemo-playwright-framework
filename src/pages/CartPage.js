import { BasePage } from './BasePage.js';
// verifying items inside the cart, removing items, and proceeding to checkout 
export class CartPage extends BasePage {
  constructor(page) {
    super(page);
    this.cartItems = page.getByTestId('inventory-item').filter({ visible: true });
    this.itemNames = page.getByTestId('inventory-item-name').filter({ visible: true });
    this.checkoutButton = page.getByTestId('checkout');
    this.continueShoppingButton = page.getByTestId('continue-shopping');
  }

  async open() {
    await this.navigate('/cart.html');
  }

  async getCartItemNames() {
    await this.waitForUrl(/.*cart\.html/);
    return await this.itemNames.allTextContents();
  }

  async removeItemByName(productName) {
    const itemContainer = this.cartItems.filter({ hasText: productName });
    await itemContainer.locator('button', { hasText: 'Remove' }).click();
  }

  async proceedToCheckout() {
    await this.checkoutButton.click();
  }
}
