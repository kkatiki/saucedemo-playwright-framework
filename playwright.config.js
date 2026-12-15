import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Path where auth.setup.js saves the logged-in session
const AUTH_FILE = 'playwright/.auth/user.json';

export default defineConfig({
  testDir: './tests',
  
  // Run tests in files in parallel
  fullyParallel: false,
  
  // Fail the build on CI if you accidentally left test.only in the source code
  forbidOnly: !!process.env.CI,
  
  // Retry on CI only to handle transient network flakes
  retries: process.env.CI ? 2 : 0,
  
  // Limit parallel workers on CI for stability; use default locally
  workers: 1,
  
  // Reporter to use (HTML report + console list)
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  // Shared settings for all projects
  use: {
    // Base URL allows using relative paths like await page.goto('/')
    baseURL: process.env.BASE_URL || 'https://saucedemo.com',

    // SauceDemo uses 'data-test' attributes for elements
    testIdAttribute: 'data-test',

    // Capture trace, screenshot, and video only when a test fails
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    // 1. Setup project: Logs in once and saves cookies/localStorage
    {
      name: 'setup',
      testMatch: /.*\.setup\.js/,
    },

    // 2. Authenticated E2E & Network tests (Chromium)
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: AUTH_FILE,
      },
      dependencies: ['setup'],
      testMatch: ['**/e2e/**/*.spec.js', '**/network/**/*.spec.js'],
      testIgnore: /tests\/auth\/.*/, // Skip unauthenticated login/MFA tests
    },

    // 3. API request & response checks
    {
      name: 'api',
      testMatch: '**/api/**/*.spec.js',
    },

    // 4. Unauthenticated tests (tests/auth/login.spec.js & mfa.example.spec.js)
    {
      name: 'unauthenticated',
      use: {
        ...devices['Desktop Chrome'],
      },
      testMatch: /tests\/auth\/.*\.spec\.js/,
    },

    // 5. Accessibility testing for WCAG 2.1 AA accessibility scan using @axe-core/playwright
    {
      name: 'accessibility',
      use: {
        ...devices['Desktop Chrome'],
        storageState: AUTH_FILE,
      },
      dependencies: ['setup'],
      testMatch: '**/accessibility/**/*.spec.js',
    },
    
    //. 6. Performance testing 
    {
      name: 'performance',
      testMatch: /tests\/performance\/.*\.spec\.js/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright/.auth/user.json',
      },
      dependencies: ['setup'],
    },
  ],
});