import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E Configuration for Event Organization Platform (Phase 9D)
 *
 * - Runs strictly against Chromium with fake media device flags for camera check-in
 * - Retains traces, videos, and screenshots ONLY on failure
 * - Connects to the isolated TEST database (eventplatform_test)
 * - Runs production mode build to exercise CSP headers, nonces, and security attributes
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1, // Sequential execution prevents database race conditions across specs
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]]
    : "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            "--no-sandbox",
          ],
        },
      },
    },
  ],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NODE_ENV: "production",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public",
      DIRECT_URL:
        process.env.TEST_DATABASE_URL ||
        "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public",
      TEST_DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public",
      E2E_TEST: "true",
      EMAIL_PROVIDER: "test_outbox",
      STORAGE_PROVIDER: "local",
      RATE_LIMIT_STORE: "postgres",
      RATE_LIMIT_SALT: "playwright-e2e-rate-limit-salt-12345",
      AUTH_SECRET: "playwright-e2e-auth-secret-32-chars-minimum-safe-12345",
      ORDER_TOKEN_SECRET: "playwright-e2e-order-secret-32-chars-minimum-safe-123",
      CRON_SECRET: "playwright-e2e-cron-secret-32-chars-minimum-safe-1234",
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://localhost:3000",
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || "https://localhost:3000",
      AUTH_TRUST_HOST: "true",
      TRUSTED_PROXY: "false",
    },
  },
});
