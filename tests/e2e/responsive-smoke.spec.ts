import { test, expect } from "./fixtures";

test.describe("E2E Responsive Viewport Smoke & Touch Target Audit", () => {
  const viewports = [
    { name: "Mobile (360px)", width: 360, height: 640 },
    { name: "Tablet (768px)", width: 768, height: 1024 },
    { name: "Desktop (1280px)", width: 1280, height: 800 },
  ];

  const publicRoutes = ["/", "/login", "/register", "/templates", "/explore"];

  for (const vp of viewports) {
    test(`verify zero horizontal overflow across public routes on ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of publicRoutes) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");

        // Assert that page content does not cause horizontal overflow
        const isOverflowing = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });

        expect(
          isOverflowing,
          `Page ${route} has horizontal overflow on ${vp.name} (scrollWidth > innerWidth)`
        ).toBeFalsy();
      }
    });
  }

  test("mobile touch target audit: primary interactive buttons are at least 44px tall at 360px viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });

    const testPages = ["/login", "/register", "/"];

    for (const route of testPages) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");

      // Check primary submit buttons on auth pages
      const buttons = page.locator('button[type="submit"], a[data-slot="button"]');
      const count = await buttons.count();

      for (let i = 0; i < Math.min(count, 3); i++) {
        const btn = buttons.nth(i);
        if (await btn.isVisible()) {
          const box = await btn.boundingBox();
          if (box) {
            expect(
              box.height,
              `Button on ${route} must satisfy WCAG minimum touch target height (>= 44px). Found: ${box.height}px`
            ).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });
});
