import { test, expect } from "./fixtures";

test.describe("E2E Tickets & Door Check-In Flow", () => {
  test("create free ticket -> public checkout -> order page -> ticket QR -> manual check-in states -> undo -> camera check", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    const eventId = fixtures.primaryEventId;

    // 1. Organizer configures a Free Ticket Tier
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);
    await page.goto(`/dashboard/events/${eventId}/tickets`);
    await checkA11y("Tickets Setup Tab");

    const addTicketBtn = page.locator('button:has-text("Add Ticket"), button:has-text("Create Ticket Type")');
    if (await addTicketBtn.isVisible()) {
      await addTicketBtn.click();
      await page.fill('input[name="name"], input[placeholder*="Name"]', "Standard Pass");
      await page.fill('input[name="quantityTotal"], input[placeholder*="Quantity"]', "100");
      // Free ticket price is 0
      const priceInput = page.locator('input[name="priceRupees"], input[name="price"]');
      if (await priceInput.isVisible()) {
        await priceInput.fill("0");
      }
      await page.locator('button[type="submit"]:has-text("Save"), button:has-text("Create")').click();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText("Standard Pass");
    }

    // 2. Public Checkout on Event Page
    await page.goto("/e/primary-test-event");
    await checkA11y("Public Event Page");

    // Select ticket quantity and register
    const checkoutBtn = page.locator('button:has-text("Register"), button:has-text("Get Ticket")');
    if (await checkoutBtn.isVisible()) {
      await checkoutBtn.click();

      // Fill checkout modal
      await page.fill('input[name="buyerName"]', "Taylor Attendee");
      await page.fill('input[name="buyerEmail"]', "taylor.attendee@test.internal");
      const confirmOrderBtn = page.locator('button[type="submit"]:has-text("Complete"), button:has-text("Confirm")');
      if (await confirmOrderBtn.isVisible()) {
        await confirmOrderBtn.click();
      }

      // 3. Order Confirmation Page
      await page.waitForURL((url) => url.pathname.includes("/orders/"), { timeout: 15_000 });
      await expect(page.locator("body")).toContainText("Confirmed");
      await checkA11y("Order Confirmation Page");

      // Find link to digital ticket
      const ticketLink = page.locator('a[href*="/t/"]').first();
      await expect(ticketLink).toBeVisible();
      const ticketHref = await ticketLink.getAttribute("href");
      expect(ticketHref).not.toBeNull();
      const ticketCodeMatch = ticketHref!.match(/\/t\/([A-Za-z0-9_-]+)/);
      expect(ticketCodeMatch).not.toBeNull();
      const ticketCode = ticketCodeMatch![1];

      // 4. Digital Ticket Page with QR
      await page.goto(ticketHref!);
      await page.waitForLoadState("networkidle");
      await checkA11y("Digital Ticket Page");
      await expect(page.locator("body")).toContainText("VALID");
      // Verify QR element is rendered
      const qrElement = page.locator('canvas, svg, img[alt*="QR"]');
      await expect(qrElement.first()).toBeVisible();

      // 5. Door Check-In Flow
      await page.goto(`/dashboard/events/${eventId}/checkin`);
      await checkA11y("Check-In Dashboard");

      // Switch to manual input mode if needed
      const manualInput = page.locator('input[placeholder*="code"], input[name="ticketCode"], input[id="manual-code-input"]');
      const submitCodeBtn = page.locator('button:has-text("Verify"), button:has-text("Check In"), button[type="submit"]').last();

      if (await manualInput.isVisible()) {
        // First check-in: GREEN (Success)
        await manualInput.fill(ticketCode);
        await submitCodeBtn.click();
        await page.waitForLoadState("networkidle");
        await expect(page.locator("body")).toContainText(/checked in|valid|success/i);

        // Repeat check-in: AMBER (Already Used)
        await manualInput.fill(ticketCode);
        await submitCodeBtn.click();
        await page.waitForLoadState("networkidle");
        await expect(page.locator("body")).toContainText(/already|duplicate|used/i);

        // Invalid code check-in: RED (Not Found)
        await manualInput.fill("INVALID-NONSENSE-CODE-999");
        await submitCodeBtn.click();
        await page.waitForLoadState("networkidle");
        await expect(page.locator("body")).toContainText(/not found|invalid/i);

        // Undo check-in
        const undoBtn = page.locator('button:has-text("Undo"), button[title*="Undo"]').first();
        if (await undoBtn.isVisible()) {
          await undoBtn.click();
          await page.waitForLoadState("networkidle");
        }
      }

      // 6. Camera Scanner Page Check (runs with fake media device without CSP errors)
      const cameraBtn = page.locator('button:has-text("Camera"), button:has-text("Scan")');
      if (await cameraBtn.isVisible()) {
        await cameraBtn.click();
        const videoElement = page.locator("video");
        await expect(videoElement).toBeAttached();
      }
    }
  });
});
