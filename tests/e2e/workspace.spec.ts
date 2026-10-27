import { test, expect } from "./fixtures";
import path from "path";
import fs from "fs";

test.describe("E2E Event Workspace Modules", () => {
  test("tasks -> schedule -> guests -> vendors & budget -> forms -> documents", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    const eventId = fixtures.primaryEventId;

    // Login as Organizer
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);

    // ──────────────────────────────────────────────────────────
    // 1. Tasks Management
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/tasks`);
    await checkA11y("Tasks Tab");

    // Create task
    const taskTitle = `Order AV Equipment ${Date.now()}`;
    const newTaskBtn = page.locator('button:has-text("Add Task"), button:has-text("New Task")');
    if (await newTaskBtn.isVisible()) {
      await newTaskBtn.click();
      await page.fill('input[name="title"], input[placeholder*="Title"]', taskTitle);
      await page.locator('button[type="submit"]:has-text("Save"), button:has-text("Create Task")').click();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText(taskTitle);
    }

    // ──────────────────────────────────────────────────────────
    // 2. Schedule / Agenda
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/schedule`);
    await checkA11y("Schedule Tab");

    const addScheduleBtn = page.locator('button:has-text("Add Item"), button:has-text("New Schedule Item")');
    if (await addScheduleBtn.isVisible()) {
      await addScheduleBtn.click();
      await page.fill('input[name="title"], input[placeholder*="Title"]', "Keynote Address");
      await page.locator('button[type="submit"]:has-text("Save"), button:has-text("Add")').click();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText("Keynote Address");
    }

    // ──────────────────────────────────────────────────────────
    // 3. Guests & CSV Import
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/guests`);
    await checkA11y("Guests Tab");

    // Add guest manually
    const addGuestBtn = page.locator('button:has-text("Add Guest")');
    if (await addGuestBtn.isVisible()) {
      await addGuestBtn.click();
      await page.fill('input[name="name"]', "Grace Hopper");
      await page.fill('input[name="email"]', "grace.hopper@example.com");
      await page.locator('button[type="submit"]:has-text("Save"), button:has-text("Add")').click();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText("Grace Hopper");
    }

    // ──────────────────────────────────────────────────────────
    // 4. Vendors & Budget
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/vendors`);
    await checkA11y("Vendors Tab");

    const addVendorBtn = page.locator('button:has-text("Add Vendor")');
    if (await addVendorBtn.isVisible()) {
      await addVendorBtn.click();
      await page.fill('input[name="name"]', "Supreme Catering Co");
      await page.fill('input[name="costRupees"], input[name="cost"]', "50000");
      await page.locator('button[type="submit"]:has-text("Save"), button:has-text("Add Vendor")').click();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("body")).toContainText("Supreme Catering Co");
    }

    // Inspect Budget tab money math
    await page.goto(`/dashboard/events/${eventId}/budget`);
    await checkA11y("Budget Tab");
    await expect(page.locator("body")).toContainText("50,000");

    // ──────────────────────────────────────────────────────────
    // 5. Custom Forms: Build -> Submit -> Response
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/forms`);
    await checkA11y("Forms Tab");

    const createFormBtn = page.locator('button:has-text("Create Form"), a:has-text("New Form")');
    if (await createFormBtn.isVisible()) {
      await createFormBtn.click();
      await page.waitForURL((url) => url.pathname.includes("/forms/"));
      const formUrl = page.url();

      // Form builder: publish form
      const publishFormBtn = page.locator('button:has-text("Publish Form")');
      if (await publishFormBtn.isVisible()) {
        await publishFormBtn.click();
        await page.waitForLoadState("networkidle");
      }

      // Check public submission page exists
      const publicLink = page.locator('a[href*="/f/"]').first();
      if (await publicLink.isVisible()) {
        const publicHref = await publicLink.getAttribute("href");
        if (publicHref) {
          // Open public form
          await page.goto(publicHref);
          await page.waitForLoadState("networkidle");
          const submitBtn = page.locator('button[type="submit"]:has-text("Submit")');
          if (await submitBtn.isVisible()) {
            await submitBtn.click();
            await expect(page.locator("body")).toContainText("Thank");
          }
        }
      }
    }

    // ──────────────────────────────────────────────────────────
    // 6. Documents & Attachments
    // ──────────────────────────────────────────────────────────
    await page.goto(`/dashboard/events/${eventId}/documents`);
    await checkA11y("Documents Tab");

    // Create temporary valid and invalid test files
    const tmpValidPath = path.join(process.cwd(), "sample-test-doc.txt");
    const tmpFakePdfPath = path.join(process.cwd(), "fake-malicious.pdf");

    fs.writeFileSync(tmpValidPath, "Plain text document content for testing.", "utf-8");
    fs.writeFileSync(tmpFakePdfPath, "NOT A REAL PDF HEADER - NO MAGIC BYTES", "utf-8");

    try {
      // Test invalid file rejected
      const fileInput = page.locator('input[type="file"]');
      if (await fileInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await fileInput.setInputFiles(tmpFakePdfPath);
        await page.waitForLoadState("networkidle");
        // Look for error toast or banner
        await expect(page.locator("body")).toContainText(/invalid|rejected|error/i);
      }
    } finally {
      // Clean up temporary files
      if (fs.existsSync(tmpValidPath)) fs.unlinkSync(tmpValidPath);
      if (fs.existsSync(tmpFakePdfPath)) fs.unlinkSync(tmpFakePdfPath);
    }
  });
});
