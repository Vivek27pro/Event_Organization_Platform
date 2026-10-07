/**
 * Email service abstraction for Event Organization Platform.
 * In Phase 1, prints formatted email links to the server console.
 * Easily swappable for Resend, SendGrid, or AWS SES in future phases.
 */

function getAppBaseUrl(): string {
  return process.env.NEXTAUTH_URL || process.env.APP_URL || "http://localhost:3000";
}

/**
 * Sends/prints an email verification link to console.
 */
export async function sendVerificationEmail(email: string, rawToken: string): Promise<void> {
  const verifyUrl = `${getAppBaseUrl()}/verify-email?token=${rawToken}`;

  console.log(`\n================== [EMAIL: VERIFY EMAIL] ==================`);
  console.log(`To:       ${email}`);
  console.log(`Action:   Verify your platform account`);
  console.log(`Link:     ${verifyUrl}`);
  console.log(`Expires:  24 hours`);
  console.log(`===========================================================\n`);
}

/**
 * Sends/prints a password reset link to console.
 */
export async function sendPasswordResetEmail(email: string, rawToken: string): Promise<void> {
  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${rawToken}`;

  console.log(`\n================= [EMAIL: RESET PASSWORD] =================`);
  console.log(`To:       ${email}`);
  console.log(`Action:   Reset your platform password`);
  console.log(`Link:     ${resetUrl}`);
  console.log(`Expires:  1 hour`);
  console.log(`===========================================================\n`);
}

/**
 * Sends/prints a personal guest invitation RSVP link to console.
 */
export async function sendGuestInvitationEmail(
  email: string,
  guestName: string,
  eventName: string,
  rawToken: string
): Promise<void> {
  const rsvpUrl = `${getAppBaseUrl()}/rsvp/${rawToken}`;

  console.log(`\n================ [EMAIL: GUEST INVITATION] ================`);
  console.log(`To:       ${email}`);
  console.log(`Guest:    ${guestName}`);
  console.log(`Event:    ${eventName}`);
  console.log(`RSVP:     ${rsvpUrl}`);
  console.log(`===========================================================\n`);
}

