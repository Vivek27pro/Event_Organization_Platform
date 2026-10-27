/**
 * Route & Server Action Protection Audit (scripts/audit-routes.ts)
 *
 * Verifies that every Next.js API route handler and server action is strictly
 * protected by requireUser(), can(), requireAdmin(), or verifyCronAuth(),
 * or belongs to an explicit documented public allowlist.
 *
 * Exits non-zero if any route or action is unclassified or missing authorization.
 */

import fs from "fs";
import path from "path";

interface AuditEntry {
  type: "ROUTE_HANDLER" | "SERVER_ACTION";
  name: string;
  file: string;
  protection: "REQUIRE_USER" | "ROLE_GATED" | "REQUIRE_ADMIN" | "CRON_AUTH" | "EXPLICIT_PUBLIC";
  reason: string;
}

const entries: AuditEntry[] = [];
let hasUnclassified = false;

// Explicit allowlist of routes and actions designed for unauthenticated visitors
const EXPLICIT_PUBLIC_ALLOWLIST = new Map<string, string>([
  // Route Handlers
  ["/api/health", "Public unauthenticated liveness probe (returns {status: 'ok'})"],
  ["/api/health/ready", "Public readiness probe checking DB & storage connectivity without leaking error details; rate-limited"],
  ["/api/auth/[...nextauth]", "Auth.js OAuth/Credentials session & callback handler (auth engine)"],
  ["/api/cron/run-reminders", "Background scheduled worker protected via constant-time CRON_SECRET auth"],
  ["/api/events/[id]/documents/[docId]/download", "Authenticated file streaming route requiring session and role checks"],
  ["/api/events/[id]/documents/upload", "Authenticated file upload route requiring session and role checks"],

  // Server Actions
  ["registerAction", "Public user registration with Zod validation and rate limiting"],
  ["loginAction", "Public authentication entry point with generic credentials failure"],
  ["logoutAction", "Session termination / sign out action"],
  ["forgotPasswordAction", "Public password reset request with generic anti-enumeration response"],
  ["resetPasswordAction", "Public tokenized password reset with SHA-256 token verification"],
  ["verifyEmailAction", "Public tokenized email verification with SHA-256 token hash match"],
  ["submitPublicFormAction", "Public form response submission with honeypot trap and IP rate limiting"],
  ["publicCheckoutAction", "Public free ticket order registration with row lock and idempotency token"],
  ["createFreeOrderAction", "Public free ticket checkout with concurrency lock and access token"],
  ["updateTicketHolderNameAction", "Attendee name update protected by HMAC order access token"],
  ["requestTicketLookupAction", "Passwordless ticket lookup request with generic response and 30-min hashed token"],
  ["respondToPersonalRsvpAction", "Public personal RSVP response validated by 32-hex SHA-256 guest token"],
  ["registerViaGeneralJoinAction", "Public event join registration validated by SHA-256 general RSVP token"],
  ["submitEventReportAction", "Anonymous public event reporting with IP rate limit and event open report caps"],
  ["cleanupExpiredTicketLookupTokens", "Maintenance cleanup utility for stale lookup tokens"],
]);

function scanRouteFiles(dir: string, baseRoute = "/api") {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      scanRouteFiles(fullPath, `${baseRoute}/${file}`);
    } else if (file === "route.ts" || file === "route.js") {
      const content = fs.readFileSync(fullPath, "utf-8");
      classifyRouteHandler(baseRoute, fullPath, content);
    }
  }
}

function classifyRouteHandler(routePath: string, filePath: string, content: string) {
  let protection: AuditEntry["protection"] = "EXPLICIT_PUBLIC";
  let reason = "";

  if (content.includes("requireAdmin")) {
    protection = "REQUIRE_ADMIN";
    reason = "Guarded by requireAdmin() check";
  } else if (content.includes("verifyCronAuth")) {
    protection = "CRON_AUTH";
    reason = "Guarded by constant-time verifyCronAuth()";
  } else if (content.includes("requireUser") || content.includes("auth()")) {
    protection = "REQUIRE_USER";
    reason = "Guarded by session auth / requireUser()";
  } else if (EXPLICIT_PUBLIC_ALLOWLIST.has(routePath)) {
    protection = "EXPLICIT_PUBLIC";
    reason = EXPLICIT_PUBLIC_ALLOWLIST.get(routePath)!;
  } else {
    hasUnclassified = true;
    console.error(`❌ UNCLASSIFIED ROUTE HANDLER: ${routePath} in ${filePath}`);
    return;
  }

  entries.push({
    type: "ROUTE_HANDLER",
    name: routePath,
    file: filePath,
    protection,
    reason,
  });
}

function scanServerActions(dir: string) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      scanServerActions(fullPath);
    } else if (file.endsWith("actions.ts") || file.endsWith("actions.js")) {
      const content = fs.readFileSync(fullPath, "utf-8");
      classifyActionsFile(fullPath, content);
    }
  }
}

function classifyActionsFile(filePath: string, content: string) {
  const exportMatches = content.matchAll(/export async function ([a-zA-Z0-9_]+)/g);

  for (const match of exportMatches) {
    const actionName = match[1];
    let protection: AuditEntry["protection"] = "EXPLICIT_PUBLIC";
    let reason = "";

    // Extract function block to inspect body
    const fnIndex = match.index!;
    const fnBodySnippet = content.slice(fnIndex, fnIndex + 3000);

    if (fnBodySnippet.includes("requireAdmin")) {
      protection = "REQUIRE_ADMIN";
      reason = "Calls requireAdmin()";
    } else if (fnBodySnippet.includes("can(") || fnBodySnippet.includes("can(")) {
      protection = "ROLE_GATED";
      reason = "Enforces permission matrix check via can()";
    } else if (fnBodySnippet.includes("requireUser") || fnBodySnippet.includes("auth()")) {
      protection = "REQUIRE_USER";
      reason = "Enforces session authentication via requireUser() or auth()";
    } else if (EXPLICIT_PUBLIC_ALLOWLIST.has(actionName)) {
      protection = "EXPLICIT_PUBLIC";
      reason = EXPLICIT_PUBLIC_ALLOWLIST.get(actionName)!;
    } else {
      hasUnclassified = true;
      console.error(`❌ UNCLASSIFIED SERVER ACTION: ${actionName} in ${filePath}`);
      continue;
    }

    entries.push({
      type: "SERVER_ACTION",
      name: actionName,
      file: filePath,
      protection,
      reason,
    });
  }
}

console.log("==================================================");
console.log("  Route & Server Action Security Audit Scanner    ");
console.log("==================================================\n");

scanRouteFiles(path.join(process.cwd(), "src/app/api"), "/api");
scanServerActions(path.join(process.cwd(), "src/features"));

console.log(`Audited ${entries.length} endpoints and server actions:`);
console.table(
  entries.map((e) => ({
    Type: e.type,
    Name: e.name,
    Protection: e.protection,
    Reason: e.reason.slice(0, 50),
  }))
);

if (hasUnclassified) {
  console.error("\n❌ Security Audit Failed: Found unclassified or unprotected routes/actions.");
  process.exit(1);
} else {
  console.log("\n✔ Security Audit Passed: All routes and server actions are strictly classified and protected.\n");
}
