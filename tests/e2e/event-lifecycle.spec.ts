import { test, expect } from "./fixtures";

test.describe("E2E Event Lifecycle & Isolation", () => {
  test("wizard create -> save draft -> publish -> edit -> cancel -> draft delete -> isolation", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    // 1. Login as primary organizer
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);

    // 2. Navigate to New Event Wizard
    await page.goto("/dashboard/events/new");
    await checkA11y("Event Creation Wizard");

    const eventName = `E2E Tech Summit ${Date.now()}`;
    await page.fill('input[id="event-name"], input[placeholder*="Name"], input[name="name"]', eventName);

    // Select category (first category button)
    const categoryBtn = page.locator('button:has-text("Conference"), button[role="radio"]').first();
    if (await categoryBtn.isVisible()) {
      await categoryBtn.click();
    }

    // Save as draft from Step 1
    const saveDraftBtn = page.locator('button:has-text("Save Draft")');
    await expect(saveDraftBtn).toBeVisible();
    await saveDraftBtn.click();

    // Verify redirected to workspace
    await page.waitForURL((url) => url.pathname.startsWith("/dashboard/events/"), { timeout: 15_000 });
    const draftEventUrl = page.url();
    const eventIdMatch = draftEventUrl.match(/\/dashboard\/events\/([a-zA-Z0-9_\-]+)/);
    expect(eventIdMatch).not.toBeNull();
    const createdEventId = eventIdMatch![1];

    await expect(page.locator("body")).toContainText("DRAFT");

    // 3. Edit & Publish event via Settings / Wizard
    await page.goto(`/dashboard/events/${createdEventId}/edit`);
    // Navigate through wizard steps to publish
    const nextBtn = page.locator('button:has-text("Next")');
    for (let step = 1; step < 7; step++) {
      if (await nextBtn.isVisible()) {
        await nextBtn.click();
        await page.waitForTimeout(300);
      }
    }

    const publishBtn = page.locator('button:has-text("Publish Event")');
    if (await publishBtn.isVisible()) {
      await publishBtn.click();
      await page.waitForURL((url) => url.pathname === `/dashboard/events/${createdEventId}`, { timeout: 15_000 });
      await expect(page.locator("body")).toContainText("PUBLISHED");
    }

    // 4. Cancel event via Settings
    await page.goto(`/dashboard/events/${createdEventId}/settings`);
    await checkA11y("Event Settings Tab");

    const cancelTrigger = page.locator('button:has-text("Cancel Event")');
    if (await cancelTrigger.isVisible()) {
      await cancelTrigger.click();
      // Fill reason modal if present
      const reasonInput = page.locator('textarea, input[placeholder*="reason"]');
      if (await reasonInput.isVisible()) {
        await reasonInput.fill("Cancelled for automated testing.");
      }
      const confirmCancelBtn = page.locator('button:has-text("Confirm Cancel"), button:has-text("Yes, Cancel")');
      if (await confirmCancelBtn.isVisible()) {
        await confirmCancelBtn.click();
      }
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText("CANCELLED");
    }

    // 5. Create a draft and delete it
    await page.goto("/dashboard/events/new");
    const draftToDeleteName = `Draft To Delete ${Date.now()}`;
    await page.fill('input[id="event-name"], input[placeholder*="Name"], input[name="name"]', draftToDeleteName);
    await page.locator('button:has-text("Save Draft")').click();
    await page.waitForURL((url) => url.pathname.startsWith("/dashboard/events/"), { timeout: 15_000 });
    const draftToDeleteId = page.url().match(/\/dashboard\/events\/([a-zA-Z0-9_\-]+)/)![1];

    await page.goto(`/dashboard/events/${draftToDeleteId}/settings`);
    const deleteBtn = page.locator('button:has-text("Delete Draft"), button:has-text("Delete Event")');
    if (await deleteBtn.isVisible()) {
      await deleteBtn.click();
      const confirmDelete = page.locator('button:has-text("Confirm Delete"), button:has-text("Yes, Delete")');
      if (await confirmDelete.isVisible()) {
        await confirmDelete.click();
      }
      await page.waitForURL((url) => url.pathname.includes("/dashboard/events"), { timeout: 15_000 });
    }

    // 6. Security & Multi-Tenant Isolation
    // Logout primary organizer
    await page.goto("/api/auth/signout");
    const signoutBtn = page.locator('button[type="submit"], input[type="submit"]');
    if (await signoutBtn.isVisible()) {
      await signoutBtn.click();
    }
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/login");

    // Login as unrelated second organizer
    await loginAs(fixtures.secondOrganizer.email, fixtures.secondOrganizer.password);

    // Second organizer attempts to open first organizer's private event workspace
    await page.goto(`/dashboard/events/${fixtures.primaryEventId}`);
    // Must receive generic 404 (not-found view)
    const secondOrgText = await page.textContent("body");
    expect(secondOrgText).toContain("404");
    expect(secondOrgText).toContain("Page Not Found");
  });
});
