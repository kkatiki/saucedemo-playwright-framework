export class ShoppingFlow {
  /**
   * @param {import('../pages/InventoryPage.js').InventoryPage} inventoryPage
   * @param {import('../pages/CartPage.js').CartPage} cartPage
   * @param {import('../pages/CheckoutPage.js').CheckoutPage} checkoutPage
   */
  constructor(inventoryPage, cartPage, checkoutPage) {
    this.inventoryPage = inventoryPage;
    this.cartPage = cartPage;
    this.checkoutPage = checkoutPage;
  }

  /**
   * Adds items to cart and navigates directly to the checkout info form
   * @param {string[]} productNames
   */
  async addProductsAndProceedToCheckout(productNames) {
    await this.inventoryPage.open();
    for (const name of productNames) {
      await this.inventoryPage.addItemByName(name);
    }
    await this.inventoryPage.goToCart();
    await this.cartPage.proceedToCheckout();
  }

  /**
   * Completes the entire purchase from inventory to confirmation screen
   * @param {string[]} productNames
   * @param {{ firstName: string, lastName: string, postalCode: string }} shippingInfo
   */
  async completePurchase(productNames, shippingInfo) {
    await this.addProductsAndProceedToCheckout(productNames);
    await this.checkoutPage.fillShippingInfo(
      shippingInfo.firstName,
      shippingInfo.lastName,
      shippingInfo.postalCode
    );
    await this.checkoutPage.continueToOverview();
    await this.checkoutPage.finishOrder();
  }
}
