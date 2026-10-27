"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/db";
import { auth, signIn, signOut } from "@/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createEmailVerificationToken,
  verifyEmailWithToken,
  createPasswordResetToken,
  consumePasswordResetToken,
} from "@/lib/tokens";
import { sendVerificationEmail, sendPasswordResetEmail } from "@/lib/email";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  type RegisterInput,
  type LoginInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type UpdateProfileInput,
  type ChangePasswordInput,
} from "./schemas";

export interface ActionResult<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

/**
 * Handles user registration with rate limiting, Zod validation,
 * bcrypt password hashing, and console email verification token generation.
 */
export async function registerAction(input: RegisterInput): Promise<ActionResult> {
  const headersList = await headers();
  const ip = getClientIp(headersList);

  const rateCheck = await checkRateLimit(`register:${ip}`, 5, 60_000);
  if (!rateCheck.success) {
    return {
      success: false,
      error: "Too many registration attempts. Please wait a minute and try again.",
    };
  }

  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input data.",
    };
  }

  const { name, email, password, intendedUse } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  // Check if email already registered
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return {
      success: false,
      error: "An account with this email address already exists.",
    };
  }

  // Hash password using bcrypt (salt 12)
  const passwordHash = await hashPassword(password);

  // Create user record
  const user = await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash,
      intendedUse: intendedUse || null,
      globalRole: "USER",
    },
  });

  // Generate verification token and print to console
  const rawToken = await createEmailVerificationToken(user.email, user.id);
  await sendVerificationEmail(user.email, rawToken);

  return {
    success: true,
    message:
      "Registration successful! Please check your email (or server terminal logs) to verify your account.",
  };
}

/**
 * Handles user login with rate limiting and generic error messages.
 */
export async function loginAction(input: LoginInput): Promise<ActionResult> {
  const headersList = await headers();
  const ip = getClientIp(headersList);

  const rateCheck = await checkRateLimit(`login:${ip}`, 5, 60_000);
  if (!rateCheck.success) {
    return {
      success: false,
      error: "Too many login attempts. Please wait a minute and try again.",
    };
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid email or password.",
    };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email.toLowerCase().trim(),
      password: parsed.data.password,
      redirect: false,
    });

    return {
      success: true,
      message: "Logged in successfully.",
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Invalid email or password.",
      };
    }
    // Re-throw if Next.js internal redirect or other unexpected error
    throw error;
  }
}

/**
 * Handles forgot password request. Always returns generic message to prevent email enumeration.
 */
export async function forgotPasswordAction(input: ForgotPasswordInput): Promise<ActionResult> {
  const headersList = await headers();
  const ip = getClientIp(headersList);

  const rateCheck = await checkRateLimit(`forgot-password:${ip}`, 5, 60_000);
  if (!rateCheck.success) {
    return {
      success: false,
      error: "Too many requests. Please wait a minute and try again.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid email address.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
  });

  if (user && !user.disabledAt) {
    const rawToken = await createPasswordResetToken(user.email, user.id);
    await sendPasswordResetEmail(user.email, rawToken);
  }

  return {
    success: true,
    message:
      "If an account with that email exists, we have printed password reset instructions to the server console.",
  };
}

/**
 * Handles resetting a password using a valid one-time token.
 */
export async function resetPasswordAction(input: ResetPasswordInput): Promise<ActionResult> {
  const headersList = await headers();
  const ip = getClientIp(headersList);

  const rateCheck = await checkRateLimit(`reset-password:${ip}`, 5, 60_000);
  if (!rateCheck.success) {
    return {
      success: false,
      error: "Too many attempts. Please wait a minute and try again.",
    };
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input.",
    };
  }

  const consumeResult = await consumePasswordResetToken(parsed.data.token);
  if (!consumeResult.success || !consumeResult.email) {
    return {
      success: false,
      error: consumeResult.error || "Invalid or expired reset token.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { email: consumeResult.email },
  });

  if (!user || user.disabledAt) {
    return {
      success: false,
      error: "Account is disabled. Please contact platform administrators.",
    };
  }

  const newHash = await hashPassword(parsed.data.password);
  await prisma.user.update({
    where: { email: consumeResult.email },
    data: { passwordHash: newHash },
  });

  return {
    success: true,
    message: "Your password has been successfully reset. You can now log in.",
  };
}

/**
 * Verifies email using verification token.
 */
export async function verifyEmailAction(token: string): Promise<ActionResult> {
  if (!token || typeof token !== "string") {
    return {
      success: false,
      error: "A valid token is required for email verification.",
    };
  }

  const result = await verifyEmailWithToken(token);
  if (!result.success) {
    return {
      success: false,
      error: result.error || "Email verification failed.",
    };
  }

  return {
    success: true,
    message: "Your email address has been verified successfully!",
  };
}

/**
 * Updates user profile name.
 */
export async function updateProfileAction(input: UpdateProfileInput): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false,
      error: "You must be logged in to update your profile.",
    };
  }

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid profile data.",
    };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { name: parsed.data.name },
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Profile updated successfully.",
  };
}

/**
 * Changes user password after validating current password.
 */
export async function changePasswordAction(input: ChangePasswordInput): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false,
      error: "You must be logged in to change your password.",
    };
  }

  const headersList = await headers();
  const ip = getClientIp(headersList);
  const rateCheck = await checkRateLimit(`change-password:${session.user.id}:${ip}`, 5, 60_000);
  if (!rateCheck.success) {
    return {
      success: false,
      error: "Too many password change attempts. Please wait a minute and try again.",
    };
  }

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid password inputs.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user || !user.passwordHash) {
    return {
      success: false,
      error: "User account not found.",
    };
  }

  const isCurrentValid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    return {
      success: false,
      error: "Current password does not match.",
    };
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: session.user.id },
    data: { passwordHash: newHash },
  });

  return {
    success: true,
    message: "Your password has been changed successfully.",
  };
}

/**
 * Signs out the current user session and redirects to /login.
 */
export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
