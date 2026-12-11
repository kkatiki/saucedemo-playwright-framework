import { test, expect } from '../../src/fixtures/baseTest.js';
import testData from '../../test-data/products.json' with { type: 'json' };

//end-to-end order completion, price total calculation, and checkout form validation using ShoppingFlow

test.describe('E2E Checkout Flows', () => {
  test('should complete a full purchase end-to-end', async ({ shoppingFlow, checkoutPage }) => {
    const productNames = testData.products.map((item) => item.name);

    await shoppingFlow.completePurchase(productNames, testData.shipping.validUser);

    await expect(checkoutPage.completeHeader).toHaveText('Thank you for your order!');
  });

  test('should calculate accurate item subtotal on checkout overview', async ({
    shoppingFlow,
    checkoutPage,
  }) => {
    const [backpack, bikeLight] = testData.products;
    const expectedSubtotal = (backpack.price + bikeLight.price).toFixed(2);

    await shoppingFlow.addProductsAndProceedToCheckout([backpack.name, bikeLight.name]);
    await checkoutPage.fillShippingInfo(
      testData.shipping.validUser.firstName,
      testData.shipping.validUser.lastName,
      testData.shipping.validUser.postalCode
    );
    await checkoutPage.continueToOverview();

    await expect(checkoutPage.subtotalLabel).toContainText(`$${expectedSubtotal}`);
  });

  test('should display validation error when shipping info is missing', async ({
    shoppingFlow,
    checkoutPage,
  }) => {
    const [backpack] = testData.products;

    await shoppingFlow.addProductsAndProceedToCheckout([backpack.name]);
    await checkoutPage.continueToOverview();

    await expect(checkoutPage.errorMessage).toContainText('First Name is required');
  });
});