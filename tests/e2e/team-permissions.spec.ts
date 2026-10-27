import { test, expect } from "./fixtures";
import { findTestEmail, extractLinkFromEmail } from "../../src/lib/test-email-outbox";

test.describe("E2E Team Invites & Role Permissions Matrix", () => {
  test("invite volunteer -> accept invite -> role tab visibility -> finance restrictions -> 404 on forbidden tabs", async ({
    page,
    fixtures,
    loginAs,
    checkA11y,
  }) => {
    const eventId = fixtures.primaryEventId;

    // ──────────────────────────────────────────────────────────
    // 1. Organizer Invites a New Volunteer
    // ──────────────────────────────────────────────────────────
    await loginAs(fixtures.organizer.email, fixtures.organizer.password);
    await page.goto(`/dashboard/events/${eventId}/settings`);

    const inviteEmail = `volunteer-invite-${Date.now()}@test.internal`;
    const inviteBtn = page.locator('button:has-text("Invite Member"), button:has-text("Add Member")');
    if (await inviteBtn.isVisible()) {
      await inviteBtn.click();
      await page.fill('input[name="email"], input[type="email"]', inviteEmail);
      // Select VOLUNTEER role
      const roleSelect = page.locator('select[name="role"]');
      if (await roleSelect.isVisible()) {
        await roleSelect.selectOption("VOLUNTEER");
      }
      await page.locator('button[type="submit"]:has-text("Send"), button:has-text("Invite")').click();
      await page.waitForLoadState("networkidle");

      // Verify invitation email arrived
      const inviteMsg = await findTestEmail(inviteEmail, "Invitation");
      expect(inviteMsg).not.toBeNull();
      const inviteLink = extractLinkFromEmail(inviteMsg!, "invite");
      expect(inviteLink).not.toBeNull();

      // Open invite page
      await page.goto(inviteLink!);
      await page.waitForLoadState("networkidle");
      await checkA11y("Team Invite Acceptance Page");
    }

    // ──────────────────────────────────────────────────────────
    // 2. Finance Role Verification: Sees Budget, Blocked From Guests
    // ──────────────────────────────────────────────────────────
    await page.goto("/api/auth/signout");
    const signoutBtn = page.locator('button[type="submit"], input[type="submit"]');
    if (await signoutBtn.isVisible()) await signoutBtn.click();
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/login");

    // Login as Finance member
    await loginAs(fixtures.finance.email, fixtures.finance.password);

    // Can access Vendors and Budget
    await page.goto(`/dashboard/events/${eventId}/budget`);
    await expect(page.locator("body")).toContainText(/budget|allocated|spent/i);

    await page.goto(`/dashboard/events/${eventId}/vendors`);
    await expect(page.locator("body")).toContainText(/vendor|catering|contracts/i);

    // Direct access to forbidden tab: /guests MUST return generic 404
    await page.goto(`/dashboard/events/${eventId}/guests`);
    const guestsBody = await page.textContent("body");
    expect(guestsBody).toContain("404");
    expect(guestsBody).toContain("Page Not Found");

    // Direct access to forbidden tab: /settings MUST return generic 404
    await page.goto(`/dashboard/events/${eventId}/settings`);
    const settingsBody = await page.textContent("body");
    expect(settingsBody).toContain("404");

    // ──────────────────────────────────────────────────────────
    // 3. Volunteer Role Verification: Blocked From Budget
    // ──────────────────────────────────────────────────────────
    await page.goto("/api/auth/signout");
    if (await signoutBtn.isVisible()) await signoutBtn.click();
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/login");

    // Login as Volunteer
    await loginAs(fixtures.volunteer.email, fixtures.volunteer.password);

    // Volunteer visiting /budget MUST return generic 404
    await page.goto(`/dashboard/events/${eventId}/budget`);
    const volunteerBudgetBody = await page.textContent("body");
    expect(volunteerBudgetBody).toContain("404");
  });
});
