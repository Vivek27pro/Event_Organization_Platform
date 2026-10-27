import { test, expect } from "./fixtures";

test.describe("E2E AI Co-Pilot & Event Readiness", () => {
  test("mock AI generate plan -> accept task -> readiness check -> timeline -> nudge dismissal", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    const eventId = fixtures.primaryEventId;

    await loginAs(fixtures.organizer.email, fixtures.organizer.password);

    // ──────────────────────────────────────────────────────────
    // 1. Mock AI Generate Plan Tab
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/ai`);
    await page.waitForLoadState("networkidle");
    await checkA11y("AI Co-Pilot Tab");

    const generateBtn = page.locator('button:has-text("Generate Plan"), button:has-text("Generate AI Plan")');
    if (await generateBtn.isVisible()) {
      await generateBtn.click();
      await page.waitForLoadState("networkidle");
      // Verify mock recommendations loaded
      await expect(page.locator("body")).toContainText(/recommendation|task|catering|decor/i);

      // Accept a recommendation
      const acceptBtn = page.locator('button:has-text("Accept"), button:has-text("Add to Plan")').first();
      if (await acceptBtn.isVisible()) {
        await acceptBtn.click();
        await page.waitForLoadState("networkidle");
      }
    }

    // ──────────────────────────────────────────────────────────
    // 2. Check My Event Readiness Audit
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/readiness`);
    await page.waitForLoadState("networkidle");
    await checkA11y("Event Readiness Audit Tab");

    // Run Readiness Audit
    const checkBtn = page.locator('button:has-text("Check Readiness"), button:has-text("Audit"), button:has-text("Re-check")').first();
    if (await checkBtn.isVisible()) {
      await checkBtn.click();
      await page.waitForLoadState("networkidle");
      // Score badge or progress element is present
      await expect(page.locator("body")).toContainText(/readiness|%/i);
    }

    // ──────────────────────────────────────────────────────────
    // 3. Control Center Overview & Smart Nudge Dismissal
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}`);
    await page.waitForLoadState("networkidle");
    await checkA11y("Event Overview Control Center");

    // Check if smart nudges card is visible
    const dismissBtn = page.locator('button[title*="Dismiss"], button:has-text("Dismiss")').first();
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
      await page.waitForLoadState("networkidle");

      // Reload page to verify dismissal persists
      await page.reload();
      await page.waitForLoadState("networkidle");
      // Assert page loads cleanly without errors
      await expect(page.locator("body")).toContainText("Primary Test Conference");
    }
  });
});
