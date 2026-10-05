import crypto from "crypto";
import { prisma } from "@/lib/db";

const VERIFICATION_TOKEN_EXPIRY_HOURS = 24;
const PASSWORD_RESET_TOKEN_EXPIRY_HOURS = 1;

/**
 * Creates a sha256 hash of a raw token.
 * Only the hash is stored in the database.
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Generates a cryptographically secure random token (32 bytes hex).
 */
export function generateRawToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Generates and stores a hashed verification token for an email/user.
 * Returns the raw token to be sent in the link.
 */
export async function createEmailVerificationToken(email: string, userId?: string) {
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);

  // Mark prior unused tokens for this identifier as used to invalidate them
  await prisma.verificationToken.updateMany({
    where: {
      identifier: email.toLowerCase(),
      used: false,
    },
    data: {
      used: true,
    },
  });

  await prisma.verificationToken.create({
    data: {
      identifier: email.toLowerCase(),
      tokenHash,
      expiresAt,
      userId,
    },
  });

  return rawToken;
}

/**
 * Verifies an email verification token.
 * Must be unused and not expired.
 * Marks token as used and sets user emailVerifiedAt.
 */
export async function verifyEmailWithToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);

  const tokenRecord = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!tokenRecord) {
    return { success: false, error: "Invalid verification link." };
  }

  if (tokenRecord.used) {
    return { success: false, error: "This verification link has already been used." };
  }

  if (new Date() > tokenRecord.expiresAt) {
    return { success: false, error: "This verification link has expired." };
  }

  // Mark token as used and verify user email
  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: tokenRecord.id },
      data: { used: true },
    }),
    prisma.user.update({
      where: { email: tokenRecord.identifier },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);

  return { success: true, email: tokenRecord.identifier };
}

/**
 * Generates and stores a hashed password reset token.
 * Returns the raw token to be sent in the link.
 */
export async function createPasswordResetToken(email: string, userId?: string) {
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);

  // Invalidate any prior unused reset tokens for this email
  await prisma.passwordResetToken.updateMany({
    where: {
      identifier: email.toLowerCase(),
      used: false,
    },
    data: {
      used: true,
    },
  });

  await prisma.passwordResetToken.create({
    data: {
      identifier: email.toLowerCase(),
      tokenHash,
      expiresAt,
      userId,
    },
  });

  return rawToken;
}

/**
 * Validates a password reset token without consuming it (for form display).
 */
export async function validatePasswordResetToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);

  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!tokenRecord || tokenRecord.used || new Date() > tokenRecord.expiresAt) {
    return null;
  }

  return tokenRecord;
}

/**
 * Consumes a password reset token and marks it used.
 */
export async function consumePasswordResetToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);

  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!tokenRecord) {
    return { success: false, error: "Invalid reset token." };
  }

  if (tokenRecord.used) {
    return { success: false, error: "This reset link has already been used." };
  }

  if (new Date() > tokenRecord.expiresAt) {
    return { success: false, error: "This reset link has expired." };
  }

  await prisma.passwordResetToken.update({
    where: { id: tokenRecord.id },
    data: { used: true },
  });

  return { success: true, email: tokenRecord.identifier };
}
