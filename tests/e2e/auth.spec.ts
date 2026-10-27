import { test, expect } from "./fixtures";
import { findTestEmail, extractLinkFromEmail } from "../../src/lib/test-email-outbox";

test.describe("E2E Auth & Account Flow", () => {
  test("register -> verify email -> login -> wrong password generic message -> logout", async ({
    page,
    checkA11y,
  }) => {
    const uniqueEmail = `test-e2e-${Date.now()}@test.internal`;
    const password = "ValidPassword123!@";

    // 1. Register
    await page.goto("/register");
    await checkA11y("Registration Page");
    await page.fill('input[name="name"]', "E2E Test User");
    await page.fill('input[name="email"]', uniqueEmail);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');

    // Wait for redirect to verification notice page
    await page.waitForURL((url) => url.pathname.includes("/verify-email") || url.pathname.includes("/login"), {
      timeout: 15_000,
    });

    // 2. Extract verification link from test outbox / Mailpit
    const verifyEmail = await findTestEmail(uniqueEmail, "Verify");
    expect(verifyEmail).not.toBeNull();
    const verifyLink = extractLinkFromEmail(verifyEmail!, "verify-email");
    expect(verifyLink).not.toBeNull();

    // 3. Complete email verification
    await page.goto(verifyLink!);
    await page.waitForLoadState("networkidle");
    const pageText = await page.textContent("body");
    expect(pageText).toContain("verified");

    // 4. Test wrong password gives generic error
    await page.goto("/login");
    await checkA11y("Login Page");
    await page.fill('input[name="email"]', uniqueEmail);
    await page.fill('input[name="password"]', "WrongPassword123!");
    await page.click('button[type="submit"]');
    await expect(page.locator("body")).toContainText("Invalid email or password");

    // 5. Login with correct password
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 15_000 });
    await expect(page).toHaveURL("/dashboard");

    // 6. Logout
    await page.goto("/api/auth/signout");
    const signoutBtn = page.locator('button[type="submit"], input[type="submit"]');
    if (await signoutBtn.isVisible()) {
      await signoutBtn.click();
    }
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/login", { timeout: 15_000 });
  });

  test("protected route redirect when unauthenticated", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL((url) => url.pathname.includes("/login"));
    expect(page.url()).toContain("/login");
  });

  test("forgot password -> reset password -> login with new password", async ({
    page,
    fixtures,
  }) => {
    const userEmail = fixtures.organizer.email;
    const newPassword = "BrandNewPassword123!@#";

    await page.goto("/forgot-password");
    await page.fill('input[name="email"]', userEmail);
    await page.click('button[type="submit"]');

    // Generic confirmation message
    await expect(page.locator("body")).toContainText("If an account exists");

    // Read reset email
    const resetEmail = await findTestEmail(userEmail, "Password");
    expect(resetEmail).not.toBeNull();
    const resetLink = extractLinkFromEmail(resetEmail!, "reset-password");
    expect(resetLink).not.toBeNull();

    // Visit reset link & set new password
    await page.goto(resetLink!);
    await page.fill('input[name="password"]', newPassword);
    await page.click('button[type="submit"]');

    // Login with new password
    await page.waitForURL((url) => url.pathname.includes("/login"), { timeout: 15_000 });
    await page.fill('input[name="email"]', userEmail);
    await page.fill('input[name="password"]', newPassword);
    await page.click('button[type="submit"]');
    await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 15_000 });
    await expect(page).toHaveURL("/dashboard");
  });

  test("disabled user is blocked from logging in", async ({ page, fixtures, db }) => {
    // Disable user directly in database
    await db.user.update({
      where: { id: fixtures.volunteer.id },
      data: {
        disabledAt: new Date(),
        disabledReason: "Terms of service violation",
      },
    });

    await page.goto("/login");
    await page.fill('input[name="email"]', fixtures.volunteer.email);
    await page.fill('input[name="password"]', fixtures.volunteer.password);
    await page.click('button[type="submit"]');

    await expect(page.locator("body")).toContainText("Account has been disabled");
  });
});
