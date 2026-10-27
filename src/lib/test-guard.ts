/**
 * Global Test Environment Guard (src/lib/test-guard.ts)
 *
 * Enforces strict safety barriers before any test suite, fixture seeder,
 * or migration runs against a database:
 * 1. Database name MUST strictly end with "_test" (e.g. eventplatform_test)
 * 2. NODE_ENV MUST NOT be "production"
 *
 * If either check fails, execution immediately halts with a loud fatal error,
 * preventing any accidental mutation of development or production databases.
 */

export interface TestGuardCheckResult {
  safe: boolean;
  dbName: string;
}

export function extractDatabaseName(urlStr?: string): string {
  if (!urlStr || typeof urlStr !== "string") return "";
  try {
    const parsed = new URL(urlStr);
    return parsed.pathname.replace(/^\//, "").split("?")[0].trim();
  } catch {
    const match = urlStr.match(/\/([a-zA-Z0-9_\-]+)(?:\?|$)/);
    return match ? match[1].trim() : "";
  }
}

export function assertTestDatabase(databaseUrl?: string, nodeEnv?: string): TestGuardCheckResult {
  const currentEnv = nodeEnv ?? process.env.NODE_ENV;
  if (currentEnv === "production") {
    const msg = "FATAL: Test execution strictly refused in production environment (NODE_ENV=production).";
    console.error(`\x1b[31m[TEST GUARD ERROR] ${msg}\x1b[0m`);
    throw new Error(msg);
  }

  const effectiveUrl =
    databaseUrl ??
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    "";

  if (!effectiveUrl) {
    const msg = "FATAL: Test execution strictly refused: No database URL provided (DATABASE_URL / TEST_DATABASE_URL is missing or empty).";
    console.error(`\x1b[31m[TEST GUARD ERROR] ${msg}\x1b[0m`);
    throw new Error(msg);
  }

  const dbName = extractDatabaseName(effectiveUrl);

  if (!dbName) {
    const msg = `FATAL: Test execution strictly refused: Unable to extract database name from connection string.`;
    console.error(`\x1b[31m[TEST GUARD ERROR] ${msg}\x1b[0m`);
    throw new Error(msg);
  }

  if (!dbName.endsWith("_test")) {
    const msg = `FATAL: Test execution strictly refused: Database name "${dbName}" does not end with "_test". Tests must NEVER run against development or production databases.`;
    console.error(`\x1b[31m[TEST GUARD ERROR] ${msg}\x1b[0m`);
    throw new Error(msg);
  }

  return { safe: true, dbName };
}
