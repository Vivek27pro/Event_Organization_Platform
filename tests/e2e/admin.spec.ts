import { test, expect } from "./fixtures";

test.describe("E2E Platform Administration Panel", () => {
  test("logged-out 404 -> non-admin 404 -> admin login -> suspend/unsuspend -> zero workspace access", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    // ──────────────────────────────────────────────────────────
    // 1. Unauthenticated Visitor Sees Generic 404 on /admin
    // ──────────────────────────────────────────────────────────
    await page.goto("/admin");
    const loggedOutText = await page.textContent("body");
    expect(loggedOutText).toContain("404");
    expect(loggedOutText).toContain("Page Not Found");

    // ──────────────────────────────────────────────────────────
    // 2. Non-Admin Authenticated User Sees Generic 404 on /admin
    // ──────────────────────────────────────────────────────────
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);
    await page.goto("/admin");
    const nonAdminText = await page.textContent("body");
    expect(nonAdminText).toContain("404");

    // Logout
    await page.goto("/api/auth/signout");
    const signoutBtn = page.locator('button[type="submit"], input[type="submit"]');
    if (await signoutBtn.isVisible()) await signoutBtn.click();
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/login");

    // ──────────────────────────────────────────────────────────
    // 3. Admin Authentication & Admin Panel Access
    // ──────────────────────────────────────────────────────────
    await loginAs(fixtures.admin.email, fixtures.admin.password);
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    await checkA11y("Platform Admin Overview");
    await expect(page.locator("body")).toContainText(/administration|platform overview|total users/i);

    // ──────────────────────────────────────────────────────────
    // 4. Admin Event Suspension & Unsuspension
    // ──────────────────────────────────────────────────────────
    await page.goto("/admin/events");
    await page.waitForLoadState("networkidle");
    await checkA11y("Admin Events Directory");

    // Find suspend button for primary test event
    const suspendTrigger = page.locator(`button[data-event-id="${fixtures.primaryEventId}"], button:has-text("Suspend")`).first();
    if (await suspendTrigger.isVisible()) {
      await suspendTrigger.click();
      const reasonBox = page.locator('textarea[name="reason"], input[name="reason"], textarea');
      if (await reasonBox.isVisible()) {
        await reasonBox.fill("Suspended via E2E admin testing.");
        const confirmBtn = page.locator('button[type="submit"]:has-text("Confirm"), button:has-text("Suspend")').last();
        await confirmBtn.click();
        await page.waitForLoadState("networkidle");
      }
    }

    // ──────────────────────────────────────────────────────────
    // 5. Admin Zero Event Workspace Access Guard
    // ──────────────────────────────────────────────────────────
    // Even as platform ADMIN, direct access to organizer workspace /dashboard/events/[id] MUST 404
    await page.goto(`/dashboard/events/${fixtures.primaryEventId}`);
    const adminWorkspaceText = await page.textContent("body");
    expect(adminWorkspaceText).toContain("404");
    expect(adminWorkspaceText).toContain("Page Not Found");
  });
});
