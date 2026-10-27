/**
 * Production Smoke Test (scripts/smoke-production.ts)
 *
 * Runs non-destructive HTTP checks against a target deployment URL:
 * - Security headers & CSP on public pages
 * - X-Powered-By absence
 * - Generic 404 on /admin for unauthenticated visitors
 * - Redirection of /dashboard to /login
 * - Safe 404 behavior on nonsense URLs (no stack traces)
 * - Rejection of invalid CRON_SECRET
 *
 * Usage:
 *   npx tsx scripts/smoke-production.ts [BASE_URL]
 */

const targetUrl = process.argv[2] || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const cleanBaseUrl = targetUrl.replace(/\/+$/, "");

interface SmokeCheckResult {
  name: string;
  passed: boolean;
  details?: string;
}

const results: SmokeCheckResult[] = [];

function check(name: string, condition: boolean, details?: string) {
  results.push({
    name,
    passed: condition,
    details,
  });
  const statusStr = condition ? "\x1b[32m[PASS]\x1b[0m" : "\x1b[31m[FAIL]\x1b[0m";
  console.log(`  ${statusStr} ${name}${details && !condition ? ` (${details})` : ""}`);
}

async function runSmokeTests() {
  console.log("==================================================");
  console.log("       Production Environment Smoke Suite        ");
  console.log(` Target Base URL: ${cleanBaseUrl}`);
  console.log("==================================================\n");

  try {
    // 1. Check Root Page (/)
    console.log("Testing Public Landing Page (/)...");
    const rootRes = await fetch(`${cleanBaseUrl}/`, {
      method: "GET",
      redirect: "manual",
    });

    const rootCsp = rootRes.headers.get("content-security-policy");
    const rootNosniff = rootRes.headers.get("x-content-type-options");
    const rootFrame = rootRes.headers.get("x-frame-options");
    const rootReferrer = rootRes.headers.get("referrer-policy");
    const rootPermissions = rootRes.headers.get("permissions-policy");
    const rootPoweredBy = rootRes.headers.get("x-powered-by");

    check("Root page returns HTTP 200", rootRes.status === 200, `Got HTTP ${rootRes.status}`);
    check("X-Powered-By is absent on /", !rootPoweredBy, `Found x-powered-by: ${rootPoweredBy}`);
    check("X-Content-Type-Options is nosniff on /", rootNosniff === "nosniff", `Got ${rootNosniff}`);
    check("X-Frame-Options is DENY on /", rootFrame === "DENY", `Got ${rootFrame}`);
    check(
      "Referrer-Policy is strict-origin-when-cross-origin on /",
      rootReferrer === "strict-origin-when-cross-origin",
      `Got ${rootReferrer}`
    );
    check(
      "Permissions-Policy restricts sensitive APIs on /",
      !!rootPermissions && rootPermissions.includes("camera=(self)"),
      `Got ${rootPermissions}`
    );
    check(
      "Content-Security-Policy contains nonce or default-src on /",
      !!rootCsp && rootCsp.includes("default-src 'self'"),
      `Got CSP: ${rootCsp?.slice(0, 50)}...`
    );

    // 2. Check /login
    console.log("\nTesting Auth Page (/login)...");
    const loginRes = await fetch(`${cleanBaseUrl}/login`, {
      method: "GET",
      redirect: "manual",
    });
    check("Login page returns HTTP 200", loginRes.status === 200, `Got HTTP ${loginRes.status}`);
    check(
      "X-Powered-By is absent on /login",
      !loginRes.headers.get("x-powered-by"),
      `Found x-powered-by: ${loginRes.headers.get("x-powered-by")}`
    );
    check(
      "X-Content-Type-Options is nosniff on /login",
      loginRes.headers.get("x-content-type-options") === "nosniff"
    );

    // 3. Check Liveness Probe (/api/health)
    console.log("\nTesting Liveness Endpoint (/api/health)...");
    const healthRes = await fetch(`${cleanBaseUrl}/api/health`, {
      method: "GET",
    });
    check("Liveness probe returns HTTP 200", healthRes.status === 200, `Got HTTP ${healthRes.status}`);
    check("X-Powered-By is absent on /api/health", !healthRes.headers.get("x-powered-by"));
    const healthJson = await healthRes.json().catch(() => null);
    check("Liveness probe returns only {status: 'ok'}", healthJson && healthJson.status === "ok");
    check(
      "Liveness probe leaks no server versions or config",
      healthJson && Object.keys(healthJson).length === 1 && !healthJson.version && !healthJson.env
    );

    // 4. Check Readiness Probe (/api/health/ready)
    console.log("\nTesting Readiness Endpoint (/api/health/ready)...");
    const readyRes = await fetch(`${cleanBaseUrl}/api/health/ready`, {
      method: "GET",
    });
    check(
      "Readiness probe returns valid status code (200 or 503)",
      readyRes.status === 200 || readyRes.status === 503,
      `Got HTTP ${readyRes.status}`
    );
    const readyJson = await readyRes.json().catch(() => null);
    check(
      "Readiness probe returns clean status enum without error details",
      readyJson && (readyJson.status === "ok" || readyJson.status === "degraded") && !readyJson.error
    );

    // 5. Check Protected Routes & Unauthorized Access
    console.log("\nTesting Authentication Gates (/admin & /dashboard)...");
    const adminRes = await fetch(`${cleanBaseUrl}/admin`, {
      method: "GET",
      redirect: "manual",
    });
    const adminBody = await adminRes.text();
    const isGeneric404 =
      adminRes.status === 404 ||
      (adminBody.includes("404") && (adminBody.includes("Page Not Found") || adminBody.includes("NEXT_HTTP_ERROR_FALLBACK;404")));
    check(
      "Unauthenticated visitor to /admin receives generic 404",
      isGeneric404,
      `Got HTTP ${adminRes.status}`
    );

    const dashboardRes = await fetch(`${cleanBaseUrl}/dashboard`, {
      method: "GET",
      redirect: "manual",
    });
    const isRedirect =
      dashboardRes.status === 307 ||
      dashboardRes.status === 302 ||
      dashboardRes.status === 308 ||
      dashboardRes.status === 303;
    const locationHeader = dashboardRes.headers.get("location");
    check(
      "Unauthenticated visitor to /dashboard is redirected to /login",
      isRedirect && (locationHeader?.includes("/login") ?? false),
      `Got HTTP ${dashboardRes.status}, location: ${locationHeader}`
    );

    // 6. Check Non-Existent Route (404 behavior)
    console.log("\nTesting 404 Route & Stack Leak Prevention...");
    const notFoundRes = await fetch(`${cleanBaseUrl}/nonsense-route-for-testing-404-${Date.now()}`, {
      method: "GET",
    });
    check("Nonsense route returns HTTP 404", notFoundRes.status === 404, `Got HTTP ${notFoundRes.status}`);
    const notFoundText = await notFoundRes.text();
    check(
      "404 response does not leak internal stack trace or file paths",
      !notFoundText.includes("node_modules") &&
        !notFoundText.includes("/Users/") &&
        !notFoundText.includes("/home/") &&
        !notFoundText.includes("at Object.<anonymous>")
    );

    // 7. Check Cron Route Authentication
    console.log("\nTesting Cron Authentication (/api/cron/run-reminders)...");
    const cronNoAuthRes = await fetch(`${cleanBaseUrl}/api/cron/run-reminders`, {
      method: "POST",
    });
    check(
      "Cron endpoint rejects unauthenticated request with HTTP 401",
      cronNoAuthRes.status === 401,
      `Got HTTP ${cronNoAuthRes.status}`
    );

    const cronWrongSecretRes = await fetch(`${cleanBaseUrl}/api/cron/run-reminders`, {
      method: "POST",
      headers: {
        "x-cron-secret": "definitely-the-wrong-cron-secret-1234567890",
      },
    });
    check(
      "Cron endpoint rejects wrong x-cron-secret with HTTP 401",
      cronWrongSecretRes.status === 401,
      `Got HTTP ${cronWrongSecretRes.status}`
    );

    const cronWrongBearerRes = await fetch(`${cleanBaseUrl}/api/cron/run-reminders`, {
      method: "POST",
      headers: {
        authorization: "Bearer definitely-wrong-bearer-secret-12345",
      },
    });
    check(
      "Cron endpoint rejects wrong Bearer token with HTTP 401",
      cronWrongBearerRes.status === 401,
      `Got HTTP ${cronWrongBearerRes.status}`
    );
  } catch (err) {
    console.error("FATAL: Failed to connect to server during smoke test:", err);
    process.exit(1);
  }

  console.log("\n==================================================");
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;
  console.log(`Smoke Test Summary: ${passed}/${total} passed (${failed} failed)`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runSmokeTests().catch((err) => {
  console.error("Smoke test unexpected error:", err);
  process.exit(1);
});
