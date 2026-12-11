import { test, expect } from '../../src/fixtures/baseTest.js';
import testData from '../../test-data/products.json' with { type: 'json' };

//product sorting (alphabetical and price) and adding/removing items in the cart

test.describe('Inventory & Cart Management', () => {
  test('should sort products by price low to high', async ({ cleanCartPage }) => {
    await cleanCartPage.sortBy('lohi');

    const prices = await cleanCartPage.getAllItemPrices();
    const sortedPrices = [...prices].sort((a, b) => a - b);

    expect(prices).toEqual(sortedPrices);
  });

  test('should sort products alphabetically Z to A', async ({ cleanCartPage }) => {
    await cleanCartPage.sortBy('za');

    const names = await cleanCartPage.getAllItemNames();
    const sortedNames = [...names].sort().reverse();

    expect(names).toEqual(sortedNames);
  });

  test('should add and remove items from cart', async ({ cleanCartPage, cartPage }) => {
    const [backpack, bikeLight] = testData.products;

    await cleanCartPage.addItemByName(backpack.name);
    await cleanCartPage.addItemByName(bikeLight.name);
    await expect(cleanCartPage.cartBadge).toHaveText('2');

    await cleanCartPage.goToCart();
    await expect(cartPage.itemNames).toHaveText([backpack.name, bikeLight.name]);

    await cartPage.removeItemByName(bikeLight.name);
    await expect(cartPage.itemNames).toHaveText([backpack.name]);
  });
});