# SauceDemo Playwright E2E Automation Framework

[![Playwright Tests](https://shields.io)](https://github.com)

A production-grade, enterprise-patterned **Playwright (JavaScript ESM)** test automation framework targeting [SauceDemo](https://saucedemo.com). Designed to demonstrate scalable test architecture, deterministic state management, isolated browser contexts, Shadow DOM traversal, Core Web Vitals & CPU-throttled performance guardrails, payment gateway resilience (Idempotency Keys, 3D Secure `iframe`s, HTTP 402 recovery), AI SSE streaming & prompt-injection guardrails, API & network interception, MFA/TOTP handling, WCAG 2.1 AA accessibility scanning, and sharded CI/CD execution.

---

## Architecture Overview

The framework enforces a strict four-layer separation of concerns so test specs read like business requirements rather than brittle DOM scripts, paired with a 3-stage sharded CI/CD pipeline:

```mermaid
flowchart LR
    subgraph Framework["4-Layer Playwright Framework"]
        direction TB
        L1["<b>Layer 1: Config & Auth Setup</b><br/>playwright.config.js<br/>auth.setup.js → storageState"]:::layer1
        L2["<b>Layer 2: Fixtures & Flows</b><br/>baseTest.js (cleanCartPage)<br/>ShoppingFlow.js"]:::layer2
        L3["<b>Layer 3: POMs, Utils & Data</b><br/>Base, Login, Inventory, Cart, Checkout<br/>totpHelper.js | products.json"]:::layer3
        L4["<b>Layer 4: Multi-Domain Test Suites</b><br/>E2E & Shadow DOM | Payments & 3DS | AI Streaming<br/>Performance & CDP | Network | API | A11y | MFA"]:::layer4

        L1 --> L2 --> L3 --> L4
    end

    subgraph CI["GitHub Actions Sharded CI/CD"]
        direction TB
        S1["<b>Stage 1: Static Analysis</b><br/>npm run lint"]:::ciStage
        S2A["<b>Stage 2A: Shard 1/2</b><br/>--shard=1/2 → blob-report-0"]:::ciShard
        S2B["<b>Stage 2B: Shard 2/2</b><br/>--shard=2/2 → blob-report-1"]:::ciShard
        S3["<b>Stage 3: Merge Reports</b><br/>npx playwright merge-reports<br/>→ Unified HTML Report"]:::ciMerge

        S1 --> S2A & S2B --> S3
    end

    Framework ==>|"Push / PR"| CI

    classDef layer1 fill:#e2e8f0,stroke:#475569,stroke-width:1.5px,color:#0f172a;
    classDef layer2 fill:#ccfbf1,stroke:#0d9488,stroke-width:1.5px,color:#0f172a;
    classDef layer3 fill:#e0e7ff,stroke:#4f46e5,stroke-width:1.5px,color:#0f172a;
    classDef layer4 fill:#dcfce7,stroke:#16a34a,stroke-width:1.5px,color:#0f172a;
    classDef ciStage fill:#f3e8ff,stroke:#7e22ce,stroke-width:1.5px,color:#0f172a;
    classDef ciShard fill:#dbeafe,stroke:#2563eb,stroke-width:1.5px,color:#0f172a;
    classDef ciMerge fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#0f172a;
```

---

## Key Engineering Highlights

- **Authentication State Reuse (`storageState`):** Logs in once during the `setup` project (`tests/setup/auth.setup.js`) and injects cached session state (`playwright/.auth/user.json`) into authenticated suites, eliminating redundant UI logins.
- **Deterministic Cart & Context Isolation:** Custom fixture lifecycle (`cleanCartPage` in `src/fixtures/baseTest.js`) clears `localStorage.removeItem('cart-contents')` before/after tests, while `browser.newContext()` isolates multi-session state across parallel contexts (`tests/e2e/shadowDomAndContexts.spec.js`).
- **Nested Shadow DOM Piercing:** Validates automatic traversal across multi-level open Web Component shadow roots (`outer-card` -> `inner-badge`) using standard user-facing locators without brittle piercing syntax (`tests/e2e/shadowDomAndContexts.spec.js`).
- **Payment Gateway Resilience & 3D Secure (`iframe`):** Verifies UUID `Idempotency-Key` headers across rapid double-clicks and dropped-connection retries, completes cross-document 3D Secure OTP challenges via `page.frameLocator()`, and validates graceful recovery from HTTP `402` card declines (`tests/payments/paymentGateway.spec.js`).
- **AI Streaming & Prompt-Injection Guardrails:** Validates incremental Server-Sent Events (`text/event-stream`) token assembly, `AbortController` stream cancellation ("Stop Generating"), XSS/HTML exfiltration sanitization, and HTTP `429` rate-limit fallback handling (`tests/ai/aiStreamingAndSafety.spec.js`).
- **Core Web Vitals & CDP Throttling Guardrails:** Enforces TTFB, FCP, LCP, and DOM Interactive budgets via W3C `PerformanceObserver` APIs, simulates 4x CPU slowdown using Chrome DevTools Protocol (`Emulation.setCPUThrottlingRate`), validates SLA latency detection on `performance_glitch_user`, and attaches JSON telemetry directly to the HTML report (`tests/performance/webVitals.spec.js`).
- **Full Network & Offline Resilience (`page.route` & CDP):** Demonstrates asset/CDN outage simulation (`route.abort()`), passive telemetry spying (`route.continue()`), synthetic JSON API mocking (`route.fulfill()`), sudden Wi-Fi disconnect/reconnect (`context.setOffline()`), and Slow 3G bandwidth/latency throttling (`tests/network/networkIntercept.spec.js`).
- **Zero-Dependency RFC 6238 TOTP / MFA:** Implements time-based one-time password generation using Node's native `node:crypto` (`src/utils/totpHelper.js`), paired with a simulated MFA challenge spec (`tests/auth/mfa.example.spec.js`).
- **API & Contract Verification:** Uses Playwright's `APIRequestContext` (`request` fixture) to validate web availability, security headers, and REST `GET`/`POST` JSON schemas (`tests/api/apiHealth.spec.js`).
- **Automated Accessibility Compliance:** Scans for critical and serious WCAG 2.1 AA violations using `@axe-core/playwright` (`tests/accessibility/a11y.spec.js`).
- **Static Type Safety & Linting without TypeScript Overhead:** Configured with `jsconfig.json` (`checkJs: true`, `NodeNext`) for full IDE autocomplete/type checking and `eslint-plugin-playwright` (`npm run lint`) to catch anti-patterns like missing `await`, conditional logic in tests, or raw CSS selectors.
- **Sharded Multi-Viewport CI/CD Pipeline:** Runs across Desktop Chrome and Mobile Chrome (`Pixel 7`) locally and in a 3-stage sharded GitHub Actions pipeline (`.github/workflows/playwright.yml`) with Playwright browser caching that merges parallel shard blob reports into a single unified HTML report.

---

## Project Structure

```text
saucedemo-playwright-portfolio/
├── .github/
│   └── workflows/
│       └── playwright.yml               # Sharded CI/CD pipeline (lint -> 2-way shard -> merged report)
├── playwright/
│   └── .auth/                           # Git-ignored folder for saved session cookies/state
│       └── user.json                    # Auto-generated by auth.setup.js
├── src/
│   ├── fixtures/
│   │   └── baseTest.js                  # Custom test.extend (injects Pages, Flows, & cleanCartPage)
│   ├── flows/
│   │   └── ShoppingFlow.js              # Business Workflows (multi-page user journeys)
│   ├── pages/
│   │   ├── BasePage.js                  # Parent class holding JSDoc @param {Page} & shared helpers
│   │   ├── LoginPage.js                 # Login screen interactions & error assertions
│   │   ├── InventoryPage.js             # Catalog sorting, filtering, & cart actions
│   │   ├── CartPage.js                  # Cart item verification & checkout navigation
│   │   └── CheckoutPage.js              # Shipping form, subtotal validation, & order completion
│   └── utils/
│       └── totpHelper.js                # RFC 6238 TOTP MFA code generator (node:crypto)
├── test-data/
│   └── products.json                    # Externalized product names, prices, & test users
├── tests/
│   ├── setup/
│   │   └── auth.setup.js                # Logs in ONCE and saves storageState
│   ├── api/
│   │   └── apiHealth.spec.js            # API health & REST contract checks (APIRequestContext)
│   ├── accessibility/
│   │   └── a11y.spec.js                 # WCAG 2.1 AA compliance scan (@axe-core/playwright)
│   ├── ai/
│   │   └── aiStreamingAndSafety.spec.js # SSE token streaming, AbortController, & XSS guardrails
│   ├── e2e/
│   │   ├── inventory.spec.js            # Product sorting & cart management (authenticated)
│   │   ├── checkout.spec.js             # End-to-end purchase, subtotal math, & validation
│   │   └── shadowDomAndContexts.spec.js # Nested Shadow DOM piercing & isolated browser contexts
│   ├── network/
│   │   └── networkIntercept.spec.js     # route.abort/continue/fulfill, offline mode, & Slow 3G CDP
│   ├── payments/
│   │   └── paymentGateway.spec.js       # Idempotency keys, 3DS iframe, & HTTP 402 decline recovery
│   ├── performance/
│   │   └── webVitals.spec.js            # Core Web Vitals budgets, 4x CDP CPU throttling, & SLA checks
│   └── auth/
│       ├── login.spec.js                # Unauthenticated & locked_out_user access control
│       └── mfa.example.spec.js          # Showcases RFC 6238 TOTP MFA testing pattern
├── .env                                 # Local secrets (Git-ignored!)
├── .env.example                         # Safe environment template committed to Git
├── .gitignore                           # Ignores .env, playwright/.auth/, blob-report/, & HTML reports
├── eslint.config.js                     # ESLint flat config with eslint-plugin-playwright
├── jsconfig.json                        # Enables VS Code autocomplete & checkJs validation
├── package.json                         # Dependencies & scripts ("type": "module")
├── playwright.config.js                 # Connects setup, API, a11y, performance, & storageState
└── README.md                            # Architecture diagram & setup guide
```

---

## Getting Started

### 1. Prerequisites

- **Node.js** v20+ LTS (CI runs on Node 22)

### 2. Installation

```bash
git clone https://github.com/kkatiki/saucedemo-playwright-framework
cd saucedemo-playwright-framework
npm ci
npx playwright install --with-deps chromium
```
