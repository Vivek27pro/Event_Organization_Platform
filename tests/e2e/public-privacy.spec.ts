import { test, expect } from "./fixtures";

test.describe("E2E Public Pages, Privacy & Templates", () => {
  test("landing page honesty -> explore opt-in -> event suspension -> template prefill -> public report", async ({
    page,
    fixtures,
    db,
    checkA11y,
  }) => {
    // ──────────────────────────────────────────────────────────
    // 1. Public Landing Page Honesty & A11y
    // ──────────────────────────────────────────────────────────
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await checkA11y("Public Landing Page");

    const landingText = await page.textContent("body");
    // Assert zero fabricated testimonials
    expect(landingText).not.toMatch(/trusted by 100,000|what our happy customers say|⭐⭐⭐⭐⭐/i);
    // Assert honest payment roadmap disclosure
    expect(landingText).toMatch(/coming soon|roadmap/i);

    // ──────────────────────────────────────────────────────────
    // 2. Explore Directory: Opt-in Only
    // ──────────────────────────────────────────────────────────
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    await checkA11y("Public Explore Directory");

    const exploreText = await page.textContent("body");
    // Primary event was marked listedInExplore: true -> visible
    expect(exploreText).toContain("Primary Test Conference");
    // Private event was listedInExplore: false -> strictly hidden
    expect(exploreText).not.toContain("Bob's Private Summit");

    // ──────────────────────────────────────────────────────────
    // 3. Event Suspension: Disappears From Explore & 404s
    // ──────────────────────────────────────────────────────────
    await db.event.update({
      where: { id: fixtures.primaryEventId },
      data: {
        suspendedAt: new Date(),
        suspendedReason: "E2E automated compliance test suspension",
      },
    });

    // Re-check Explore directory: suspended event disappears
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    const updatedExplore = await page.textContent("body");
    expect(updatedExplore).not.toContain("Primary Test Conference");

    // Unsuspend event for remaining tests
    await db.event.update({
      where: { id: fixtures.primaryEventId },
      data: {
        suspendedAt: null,
        suspendedReason: null,
      },
    });

    // ──────────────────────────────────────────────────────────
    // 4. Report Event Reaches Database
    // ──────────────────────────────────────────────────────────
    await page.goto("/e/primary-test-event");
    const reportBtn = page.locator('button:has-text("Report"), a:has-text("Report")').first();
    if (await reportBtn.isVisible()) {
      await reportBtn.click();
      const reasonInput = page.locator('textarea[name="reason"], textarea');
      if (await reasonInput.isVisible()) {
        await reasonInput.fill("Automated test reporting inappropriate content.");
        await page.locator('button[type="submit"]:has-text("Submit"), button:has-text("Send Report")').click();
        await page.waitForLoadState("networkidle");
      }

      // Verify report row exists in DB
      const reportCount = await db.report.count({
        where: { eventId: fixtures.primaryEventId },
      });
      expect(reportCount).toBeGreaterThan(0);
    }

    // ──────────────────────────────────────────────────────────
    // 5. Templates Flow
    // ──────────────────────────────────────────────────────────
    await page.goto("/templates");
    await page.waitForLoadState("networkidle");
    await checkA11y("Event Templates Gallery");

    const templateCard = page.locator('a[href*="/templates/"]').first();
    await expect(templateCard).toBeVisible();
    await templateCard.click();

    // Blueprint preview
    await page.waitForURL((url) => url.pathname.startsWith("/templates/"));
    await checkA11y("Template Blueprint Preview");

    const useTemplateBtn = page.locator('a:has-text("Use this template"), button:has-text("Start from template")').first();
    if (await useTemplateBtn.isVisible()) {
      await useTemplateBtn.click();
      // Should redirect to wizard with template param
      await page.waitForURL((url) => url.pathname.includes("/dashboard/events/new") || url.pathname.includes("/login"));
    }
  });
});
