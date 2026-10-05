import { prisma } from "../src/lib/db";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { checkRateLimit } from "../src/lib/rate-limit";
import {
  createEmailVerificationToken,
  verifyEmailWithToken,
  createPasswordResetToken,
  consumePasswordResetToken,
} from "../src/lib/tokens";
import { can } from "../src/lib/permissions";
import { registerSchema } from "../src/features/auth/schemas";

async function runTests() {
  console.log("================ STARTING PHASE 1 TEST SUITE ================");

  // 1. Zod Schema Validation
  console.log("\n[Test 1] Testing Zod Validation...");
  const invalidEmail = registerSchema.safeParse({
    name: "Test",
    email: "notanemail",
    password: "password123",
  });
  if (invalidEmail.success) throw new Error("Validation should fail on invalid email");

  const shortPassword = registerSchema.safeParse({
    name: "Test",
    email: "test@example.com",
    password: "short",
  });
  if (shortPassword.success) throw new Error("Validation should fail on short password (< 8 chars)");

  const validRegistration = registerSchema.safeParse({
    name: "Alice Organizer",
    email: "alice@example.com",
    password: "supersecurepassword123",
    intendedUse: "ORGANIZE",
  });
  if (!validRegistration.success) throw new Error("Validation failed on valid registration");
  console.log("✓ Zod validation passed!");

  // 2. Password Hashing with bcrypt
  console.log("\n[Test 2] Testing Password Hashing & Verification...");
  const rawPw = "SuperSecret123!";
  const hash = await hashPassword(rawPw);
  if (!hash.startsWith("$2a$") && !hash.startsWith("$2b$")) {
    throw new Error("Invalid bcrypt hash format: " + hash);
  }
  const matchValid = await verifyPassword(rawPw, hash);
  const matchInvalid = await verifyPassword("WrongPassword!", hash);
  if (!matchValid) throw new Error("verifyPassword failed on correct password");
  if (matchInvalid) throw new Error("verifyPassword passed on incorrect password");
  console.log("✓ Password hashing & verification passed!");

  // 3. Rate Limiter (sliding window)
  console.log("\n[Test 3] Testing Rate Limiting (5 attempts/min)...");
  const testIp = "test-ip-12345";
  for (let i = 1; i <= 5; i++) {
    const check = checkRateLimit(`login:${testIp}`, 5, 60_000);
    if (!check.success) throw new Error(`Rate limit should have allowed request ${i}`);
  }
  const blockedCheck = checkRateLimit(`login:${testIp}`, 5, 60_000);
  if (blockedCheck.success) throw new Error("Rate limit should have blocked 6th request");
  console.log("✓ Rate limiting correctly blocked 6th attempt!");

  // 4. Clean up test users in DB
  const testEmail = `tester_${Date.now()}@example.com`;
  await prisma.user.deleteMany({ where: { email: { contains: "tester_" } } });

  // 5. User Creation & Model Verification
  console.log("\n[Test 4] Testing User Creation in PostgreSQL...");
  const createdUser = await prisma.user.create({
    data: {
      name: "Test User",
      email: testEmail,
      passwordHash: hash,
      globalRole: "USER",
      intendedUse: "ORGANIZE",
    },
  });
  if (!createdUser.id || createdUser.email !== testEmail || createdUser.globalRole !== "USER") {
    throw new Error("User creation failed or model fields mismatch");
  }
  console.log("✓ User created with cuid id:", createdUser.id);

  // 6. Email Verification Token Flow
  console.log("\n[Test 5] Testing Email Verification Token Flow...");
  const rawVerifyToken = await createEmailVerificationToken(testEmail, createdUser.id);

  // Check database stored only hash
  const storedToken = await prisma.verificationToken.findFirst({
    where: { identifier: testEmail, used: false },
  });
  if (!storedToken) throw new Error("Token record not found in DB");
  if (storedToken.tokenHash === rawVerifyToken) {
    throw new Error("Raw token was stored in DB! Only hash must be stored.");
  }

  // Verify with valid raw token
  const verifyRes = await verifyEmailWithToken(rawVerifyToken);
  if (!verifyRes.success) throw new Error("verifyEmailWithToken failed: " + verifyRes.error);

  const verifiedUser = await prisma.user.findUnique({ where: { email: testEmail } });
  if (!verifiedUser?.emailVerifiedAt) throw new Error("User emailVerifiedAt was not set");

  // Re-verify with same token (single use test)
  const reusedVerifyRes = await verifyEmailWithToken(rawVerifyToken);
  if (reusedVerifyRes.success) throw new Error("Reusing verification token should fail!");
  console.log("✓ Email verification token is single-use and properly marks emailVerifiedAt!");

  // 7. Password Reset Token Flow
  console.log("\n[Test 6] Testing Password Reset Flow...");
  const rawResetToken = await createPasswordResetToken(testEmail, createdUser.id);
  const storedReset = await prisma.passwordResetToken.findFirst({
    where: { identifier: testEmail, used: false },
  });
  if (!storedReset) throw new Error("Reset token record not found");
  if (storedReset.tokenHash === rawResetToken) {
    throw new Error("Raw reset token stored in DB! Only hash must be stored.");
  }

  // Consume reset token
  const consumeRes = await consumePasswordResetToken(rawResetToken);
  if (!consumeRes.success) throw new Error("consumePasswordResetToken failed: " + consumeRes.error);

  // Re-consume (single-use test)
  const reConsumeRes = await consumePasswordResetToken(rawResetToken);
  if (reConsumeRes.success) throw new Error("Reusing reset token should fail!");

  // Update password in DB
  const newPw = "BrandNewPassword2026!";
  const newHash = await hashPassword(newPw);
  await prisma.user.update({
    where: { email: testEmail },
    data: { passwordHash: newHash },
  });
  const updatedUser = await prisma.user.findUnique({ where: { email: testEmail } });
  const checkNewPw = await verifyPassword(newPw, updatedUser!.passwordHash);
  if (!checkNewPw) throw new Error("Password was not updated properly");
  console.log("✓ Password reset token verified as single-use and password updated!");

  // 8. Permissions Skeleton
  console.log("\n[Test 7] Testing Permissions Skeleton can()...");
  const adminUser = { id: "admin-1", globalRole: "ADMIN" as const };
  const standardUser = { id: "user-1", globalRole: "USER" as const };

  if (!can(adminUser, "admin:access")) throw new Error("ADMIN should have admin:access");
  if (!can(adminUser, "event:create")) throw new Error("ADMIN should have event:create");
  if (can(standardUser, "admin:access")) throw new Error("USER should NOT have admin:access");
  if (can(null, "admin:access")) throw new Error("Unauthenticated should NOT have admin:access");
  if (can(standardUser, "unknown:permission")) throw new Error("Default deny failed");
  console.log("✓ Permissions skeleton can() passed all checks!");

  console.log("\n================ ALL TESTS PASSED SUCCESSFULLY! ================\n");
}

runTests()
  .catch((err) => {
    console.error("Test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
