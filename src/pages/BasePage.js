export class BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
  }

  /**
   * Navigate to a path relative to baseURL in playwright.config.js
   * @param {string} path
   */
  async navigate(path = '/') {
    await this.page.goto(path);
  }

  /**
   * Wait until the browser URL matches a string or RegExp
   * @param {string | RegExp} urlPattern
   */
  async waitForUrl(urlPattern) {
    await this.page.waitForURL(urlPattern);
  }
}