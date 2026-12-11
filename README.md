# SauceDemo Playwright Test Automation Framework

[![Playwright Tests](https://github.com)](https://github.com)

An end-to-end UI and network test automation framework built with **Playwright** and **JavaScript (ES Modules)** for [SauceDemo](https://saucedemo.com). Designed with scalable architecture patterns, reusable authentication state, custom fixtures, and automated CI execution via GitHub Actions.

---

## Key Architecture & Features

- **Page Object Model (`src/pages/`):** Encapsulates UI locators (`data-test` attributes & accessible roles) and atomic page actions (`BasePage`, `LoginPage`, `InventoryPage`, `CartPage`, `CheckoutPage`).
- **Business Flow Layer (`src/flows/`):** Abstracts multi-step user journeys (such as full checkout flows) into clean, reusable workflows (`ShoppingFlow`).
- **Custom Fixtures & State Isolation (`src/fixtures/baseTest.js`):** Injects Page Objects and flows directly into tests, including a `cleanCartPage` setup/teardown fixture that resets `localStorage` (`cart-contents`) between runs to prevent state leakage.
- **Reusable Authentication (`tests/setup/auth.setup.js`):** Logs in once during the `setup` project and saves browser `storageState` (`playwright/.auth/user.json`) for authenticated test projects, while keeping an `unauthenticated` project for login and access-control tests.
- **Multi-Project & Mobile Coverage (`playwright.config.js`):** Executes across `setup`, `unauthenticated`, Desktop `chromium`, and `mobile-chrome` (Pixel 7 emulation).
- **Network Interception (`tests/network/networkIntercept.spec.js`):** Validates application behavior under mocked or intercepted network conditions.
- **Static Analysis & JSDoc Type Checking:** Configured with `eslint-plugin-playwright` (`eslint.config.js`) and `jsconfig.json` (`checkJs: true`, `NodeNext`) for editor-level type safety without a TypeScript build step.
- **CI/CD Pipeline (`.github/workflows/playwright.yml`):** Automatically runs ESLint and Playwright tests on pushes and pull requests to `main`, uploading HTML test reports as build artifacts.

---

## Project Structure

```text
├── .github/workflows/
│   └── playwright.yml          # GitHub Actions CI pipeline
├── src/
│   ├── fixtures/
│   │   └── baseTest.js         # Custom Playwright fixtures & cart reset lifecycle
│   ├── flows/
│   │   └── ShoppingFlow.js     # Multi-step business workflows
│   └── pages/
│       ├── BasePage.js         # Shared navigation & URL helpers
│       ├── LoginPage.js        # Login page locators & actions
│       ├── InventoryPage.js    # Product catalog, sorting & cart badge actions
│       ├── CartPage.js         # Cart verification & item removal
│       └── CheckoutPage.js     # Checkout information, overview & completion
├── test-data/
│   └── products.json           # Externalized test data
├── tests/
│   ├── auth/
│   │   └── login.spec.js       # Locked-out user, invalid login & route guard tests
│   ├── e2e/
│   │   ├── checkout.spec.js    # End-to-end purchase, subtotal & form validation tests
│   │   └── inventory.spec.js   # Price/alphabetical sorting & cart management tests
│   ├── network/
│   │   └── networkIntercept.spec.js # Request/response interception tests
│   └── setup/
│       └── auth.setup.js       # Authentication setup generating storageState
├── .env.example                # Environment variable template
├── eslint.config.js            # ESLint + eslint-plugin-playwright rules
├── jsconfig.json               # JSDoc type-checking configuration
├── package.json                # Dependencies and npm scripts
└── playwright.config.js        # Playwright projects, reporters & runner settings
```

---

## Getting Started

### Prerequisites

- **Node.js** v20 or higher
- **npm**

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com
   cd saucedemo-playwright-framework
   ```

2. **Install dependencies and Playwright browsers:**

   ```bash
   npm install
   npx playwright install chromium
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your values if needed:
   ```env
   BASE_URL=https://saucedemo.com
   SAUCE_USERNAME=standard_user
   SAUCE_PASSWORD=secret_sauce
   ```

---

## Running Tests & Linter

| Command                        | Description                                                          |
| :----------------------------- | :------------------------------------------------------------------- |
| `npx playwright test`          | Run the entire test suite (setup, unauthenticated, desktop & mobile) |
| `npx playwright test --ui`     | Open Playwright Interactive UI Mode                                  |
| `npx playwright test --headed` | Run tests in headed browser mode                                     |
| `npx playwright show-report`   | Open the last generated HTML test report                             |
| `npm run lint`                 | Run ESLint with `eslint-plugin-playwright` checks                    |

---

## CI/CD Setup (GitHub Actions)

The workflow in `.github/workflows/playwright.yml` targets the `SauceDemo` GitHub Environment. To run it on a fork:

1. Navigate to **Settings → Environments → SauceDemo** (or create the `SauceDemo` environment).
2. Add **Environment Variables**:
   - `BASE_URL` = `https://saucedemo.com`
   - `SAUCE_USERNAME` = `standard_user`
3. Add **Environment Secrets**:
   - `SAUCE_PASSWORD` = `secret_sauce`
   - `MFA_TOTP_SECRET` = _(optional)_
