/**
 * Unified Unit & Phase Test Runner (scripts/run-all-unit-tests.ts)
 *
 * Runs all phase test suites sequentially against the isolated test database.
 * Fails immediately upon the first assertion failure.
 */

import { execSync } from "child_process";
import { assertTestDatabase } from "../src/lib/test-guard";

const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public";

// Enforce strict test database safety guard
assertTestDatabase(testDbUrl);

const testSuites = [
  "scripts/test-guard.ts",
  "scripts/test-phase1.ts",
  "scripts/test-phase2.ts",
  "scripts/test-phase3a.ts",
  "scripts/test-phase3b.ts",
  "scripts/test-phase4a.ts",
  "scripts/test-phase4b.ts",
  "scripts/test-phase5a.ts",
  "scripts/test-phase5b.ts",
  "scripts/test-phase6a.ts",
  "scripts/test-phase6c.ts",
  "scripts/test-phase7a.ts",
  "scripts/test-phase7b.ts",
  "scripts/test-phase8a.ts",
  "scripts/test-phase8b.ts",
  "scripts/test-phase9a.ts",
  "scripts/test-phase9b.ts",
  "scripts/test-phase9c.ts",
];

console.log("==================================================");
console.log("   Running All Test Suites on Isolated Test DB    ");
console.log(`   Target DB: ${testDbUrl}`);
console.log("==================================================\n");

const env: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL: testDbUrl,
  DIRECT_URL: testDbUrl,
  TEST_DATABASE_URL: testDbUrl,
  NODE_ENV: "test",
};

// Seed baseline system categories on the test database
console.log("▶ Seeding system categories on test database...");
execSync("npx prisma db seed", { stdio: "inherit", env });
console.log("✔ Test database seeded.\n");

for (const suite of testSuites) {
  console.log(`\n▶ Running ${suite}...`);
  try {
    execSync(`npx tsx ${suite}`, {
      stdio: "inherit",
      env,
    });
    console.log(`✔ Finished ${suite} successfully.`);
  } catch (err) {
    console.error(`\n❌ Execution failed on ${suite}. Aborting test run.`);
    process.exit(1);
  }
}

console.log("\n==================================================");
console.log("   🎉 ALL PHASE SUITES PASSED ON TEST DATABASE!   ");
console.log("==================================================\n");
