import { test as base, expect, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { seedTestFixtures, type TestFixtures } from "../fixtures/seed-fixtures";
import { assertTestDatabase } from "../../src/lib/test-guard";

// Shared Prisma instance for test database
const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public";

let prismaInstance: PrismaClient | null = null;
export function getTestPrisma(): PrismaClient {
  if (!prismaInstance) {
    assertTestDatabase(testDbUrl);
    prismaInstance = new PrismaClient({
      datasources: {
        db: {
          url: testDbUrl,
        },
      },
      log: ["error"],
    });
  }
  return prismaInstance;
}

export interface CustomFixtures {
  fixtures: TestFixtures;
  db: PrismaClient;
  checkA11y: (contextName: string) => Promise<void>;
  loginAs: (email: string, password?: string) => Promise<void>;
}

/**
 * Extended Playwright test with global safety monitors:
 * - Fails test on any console message mentioning Content Security Policy / CSP
 * - Fails test on any uncaught page runtime errors
 * - Fails test on any 5xx server responses
 * - Provides accessibility checker failing on serious/critical violations
 */
export const test = base.extend<CustomFixtures>({
  db: async ({}, use) => {
    const prisma = getTestPrisma();
    await use(prisma);
  },

  fixtures: async ({ db }, use) => {
    const seeded = await seedTestFixtures(db);
    await use(seeded);
  },

  page: async ({ page }, use) => {
    const cspViolations: string[] = [];
    const pageErrors: Error[] = [];
    const server5xxErrors: string[] = [];

    page.on("console", (msg) => {
      const text = msg.text();
      const lower = text.toLowerCase();
      if (
        (msg.type() === "error" || msg.type() === "warning") &&
        (lower.includes("content security policy") || lower.includes("csp") || lower.includes("violates the following"))
      ) {
        cspViolations.push(text);
      }
    });

    page.on("pageerror", (error) => {
      pageErrors.push(error);
    });

    page.on("response", (res) => {
      if (res.status() >= 500) {
        server5xxErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await use(page);

    // Assert zero CSP violations
    if (cspViolations.length > 0) {
      throw new Error(`Content Security Policy violation detected:\n${cspViolations.join("\n")}`);
    }

    // Assert zero uncaught page runtime errors
    if (pageErrors.length > 0) {
      throw new Error(`Uncaught browser page error(s) detected:\n${pageErrors.map((e) => e.message).join("\n")}`);
    }

    // Assert zero 5xx server errors
    if (server5xxErrors.length > 0) {
      throw new Error(`5xx server error response(s) received:\n${server5xxErrors.join("\n")}`);
    }
  },

  checkA11y: async ({ page }, use) => {
    const checker = async (contextName: string) => {
      // Wait for network idle before running axe
      await page.waitForLoadState("domcontentloaded");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .disableRules(["color-contrast"]) // minor contrast nuances handled in UX-CHECKLIST
        .analyze();

      const criticalViolations = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );

      if (criticalViolations.length > 0) {
        const summary = criticalViolations
          .map((v) => `[${v.impact?.toUpperCase()}] ${v.id}: ${v.help} (${v.nodes.length} instances)`)
          .join("\n");
        throw new Error(`Accessibility violations on ${contextName}:\n${summary}`);
      }
    };
    await use(checker);
  },

  loginAs: async ({ page, fixtures }, use) => {
    const loginFn = async (email: string, password?: string) => {
      const pwd = password || fixtures.organizer.password;
      await page.goto("/login");
      await page.fill('input[name="email"], input[type="email"]', email);
      await page.fill('input[name="password"], input[type="password"]', pwd);
      await page.click('button[type="submit"]');
      await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15_000 });
    };
    await use(loginFn);
  },
});

export { expect };
