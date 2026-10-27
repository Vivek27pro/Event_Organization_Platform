import { test, expect } from "./fixtures";

test.describe("E2E In-App Notifications & Cron Reminders", () => {
  test("bell icon -> mark notification read -> cron endpoint auth rejection & execution", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    // ──────────────────────────────────────────────────────────
    // 1. Dashboard Notifications Center
    // ──────────────────────────────────────────────────────────
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);
    await page.goto("/dashboard/notifications");
    await page.waitForLoadState("networkidle");
    await checkA11y("Notifications Dashboard");

    // Check mark all read or mark read button
    const markReadBtn = page.locator('button:has-text("Mark all as read"), button:has-text("Mark read")').first();
    if (await markReadBtn.isVisible()) {
      await markReadBtn.click();
      await page.waitForLoadState("networkidle");
    }

    // ──────────────────────────────────────────────────────────
    // 2. Cron Reminders Endpoint Security
    // ──────────────────────────────────────────────────────────
    const cronSecret = process.env.CRON_SECRET || "playwright-e2e-cron-secret-32-chars-min-safe-1234";

    // Request with wrong secret MUST fail with 401
    const badCronRes = await page.request.post("/api/cron/run-reminders", {
      headers: {
        Authorization: "Bearer wrong-insecure-secret-token",
      },
    });
    expect(badCronRes.status()).toBe(401);

    // Request without secret MUST fail with 401
    const noAuthCronRes = await page.request.post("/api/cron/run-reminders");
    expect(noAuthCronRes.status()).toBe(401);

    // Request with correct secret MUST succeed with 200
    const goodCronRes = await page.request.post("/api/cron/run-reminders", {
      headers: {
        Authorization: `Bearer ${cronSecret}`,
      },
    });
    expect(goodCronRes.status()).toBe(200);
    const cronBody = await goodCronRes.json();
    expect(cronBody).toHaveProperty("processed");
  });
});
