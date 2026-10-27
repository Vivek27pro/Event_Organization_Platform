/**
 * Test Suite for Test Database Guard (scripts/test-guard.ts)
 */

import { assertTestDatabase, extractDatabaseName } from "../src/lib/test-guard";

let passed = 0;
let total = 0;

function assert(condition: boolean, msg: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✓ \x1b[32mPASS\x1b[0m: ${msg}`);
  } else {
    console.error(`  ✗ \x1b[31mFAIL\x1b[0m: ${msg}`);
    throw new Error(`Test assertion failed: ${msg}`);
  }
}

console.log("==================================================");
console.log("        Testing Global Test Database Guard        ");
console.log("==================================================\n");

// 1. extractDatabaseName
assert(
  extractDatabaseName("postgresql://user:pass@localhost:5432/eventplatform_test?schema=public") === "eventplatform_test",
  "extractDatabaseName parses standard PostgreSQL URL with query parameters"
);
assert(
  extractDatabaseName("postgresql://localhost:5432/my_app_test") === "my_app_test",
  "extractDatabaseName parses URL without query parameters"
);
assert(
  extractDatabaseName("postgres://app:secret@db.internal:5432/production_db") === "production_db",
  "extractDatabaseName parses production database name"
);

// 2. Refuses production environment
let prodThrew = false;
try {
  assertTestDatabase("postgresql://user:pass@localhost:5432/eventplatform_test", "production");
} catch (e: any) {
  prodThrew = e.message.includes("production environment");
}
assert(prodThrew, "assertTestDatabase strictly refuses execution when NODE_ENV=production");

// 3. Refuses non-test database name
let nonTestThrew = false;
try {
  assertTestDatabase("postgresql://user:pass@localhost:5432/eventplatform", "development");
} catch (e: any) {
  nonTestThrew = e.message.includes("does not end with \"_test\"");
}
assert(nonTestThrew, "assertTestDatabase strictly refuses database name 'eventplatform' not ending with '_test'");

// 4. Refuses empty URL
let emptyUrlThrew = false;
try {
  assertTestDatabase("", "development");
} catch (e: any) {
  emptyUrlThrew = e.message.includes("No database URL provided");
}
assert(emptyUrlThrew, "assertTestDatabase strictly refuses empty database URL");

// 5. Allows valid test database
const res = assertTestDatabase(
  "postgresql://eop_user:eop_password@localhost:5432/eventplatform_test?schema=public",
  "test"
);
assert(res.safe && res.dbName === "eventplatform_test", "assertTestDatabase permits safe test database (eventplatform_test)");

console.log(`\nAll Guard Tests Passed: ${passed}/${total}\n`);
