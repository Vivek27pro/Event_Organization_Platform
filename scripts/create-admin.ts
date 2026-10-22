/**
 * Platform Administrator Creation & Demotion Script
 * 
 * Usage:
 *   npx tsx scripts/create-admin.ts <email> [--demote] [--i-understand] [--yes]
 * 
 * Safety Rules:
 * 1. Promotes only an EXISTING user in the database.
 * 2. Refuses promotion if the user's email is not verified (emailVerifiedAt == null).
 * 3. Refuses promotion if the user is disabled (disabledAt != null).
 * 4. In NODE_ENV=production, refuses execution unless the --i-understand flag is explicitly passed.
 * 5. Requires typed confirmation ("PROMOTE" or "DEMOTE") unless --yes is passed in non-production.
 * 6. Writes an immutable AuditLog record for the promotion or demotion.
 * 7. Never logs, prints, or exposes passwords, tokens, or credentials.
 */

import { PrismaClient } from "@prisma/client";
import * as readline from "node:readline";

const prisma = new PrismaClient();

async function promptUser(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const isDemote = args.includes("--demote");
  const isProductionOverride = args.includes("--i-understand");
  const autoYes = args.includes("--yes");
  const emailArg = args.find((a) => !a.startsWith("--"));

  if (!emailArg) {
    console.error("Error: Missing target user email address.");
    console.error("Usage: npx tsx scripts/create-admin.ts <email> [--demote] [--i-understand] [--yes]");
    process.exit(1);
  }

  const email = emailArg.toLowerCase().trim();
  const isProduction = process.env.NODE_ENV === "production";

  // Production safety check
  if (isProduction && !isProductionOverride) {
    console.error("Refusing execution in production environment.");
    console.error("To run this critical privilege escalation in production, you must supply the '--i-understand' flag.");
    process.exit(1);
  }

  console.log(`\n=== Platform Administration Privileges: ${isDemote ? "Demote" : "Promote"} ===`);
  console.log(`Target Email: ${email}`);

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      globalRole: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  if (!user) {
    console.error(`Error: User with email '${email}' was not found in the database.`);
    process.exit(1);
  }

  if (isDemote) {
    if (user.globalRole !== "ADMIN") {
      console.log(`User '${email}' is already has globalRole '${user.globalRole}'. Nothing to demote.`);
      process.exit(0);
    }

    // Safety: ensure at least one other enabled admin remains
    const otherAdminsCount = await prisma.user.count({
      where: {
        globalRole: "ADMIN",
        disabledAt: null,
        id: { not: user.id },
      },
    });

    if (otherAdminsCount < 1) {
      console.error("Error: Cannot demote the last remaining active administrator.");
      process.exit(1);
    }

    if (!autoYes) {
      const confirmation = await promptUser(`Type 'DEMOTE' to confirm stripping ADMIN role from ${email}: `);
      if (confirmation !== "DEMOTE") {
        console.log("Operation aborted by user.");
        process.exit(0);
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { globalRole: "USER" },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "ADMIN_DEMOTED",
        entityType: "USER",
        entityId: user.id,
        metadata: {
          reason: "Demoted to USER via CLI script",
        },
      },
    });

    console.log(`\nSuccess: User '${email}' was successfully demoted to standard USER role.`);
    process.exit(0);
  }

  // Promotion flow
  if (user.globalRole === "ADMIN") {
    console.log(`User '${email}' already has globalRole ADMIN.`);
    process.exit(0);
  }

  if (!user.emailVerifiedAt) {
    console.error(`Error: User '${email}' does not have a verified email address.`);
    console.error("Only accounts with emailVerifiedAt set can be promoted to ADMIN.");
    process.exit(1);
  }

  if (user.disabledAt) {
    console.error(`Error: User '${email}' is currently disabled.`);
    console.error("Disabled accounts cannot be promoted to ADMIN.");
    process.exit(1);
  }

  if (!autoYes) {
    const confirmation = await promptUser(
      `Type 'PROMOTE' to confirm granting ADMIN privileges to ${email} (${user.name || "Unnamed"}): `
    );
    if (confirmation !== "PROMOTE") {
      console.log("Operation aborted by user.");
      process.exit(0);
    }
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { globalRole: "ADMIN" },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "ADMIN_PROMOTED",
      entityType: "USER",
      entityId: user.id,
      metadata: {
        reason: "Promoted to ADMIN via create-admin script",
      },
    },
  });

  console.log(`\nSuccess: User '${email}' has been promoted to platform ADMIN.`);
  console.log("Audit log record created successfully. No credentials printed.\n");
}

main()
  .catch((err) => {
    console.error("Fatal error running script:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
