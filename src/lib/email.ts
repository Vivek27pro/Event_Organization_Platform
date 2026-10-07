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

/**
 * Sends/prints an order confirmation email link to console.
 * NOTE: Per Phase 6A privacy rules, this simulation is the only place
 * the buyer's email may appear in the server console.
 */
export async function sendOrderConfirmationEmail(params: {
  buyerEmail: string;
  buyerName: string;
  eventName: string;
  rawToken: string;
  ticketCount: number;
}): Promise<void> {
  const confirmationUrl = `${getAppBaseUrl()}/orders/${params.rawToken}`;

  console.log(`\n============== [EMAIL: ORDER CONFIRMATION] ==============`);
  console.log(`To:           ${params.buyerEmail}`);
  console.log(`Name:         ${params.buyerName}`);
  console.log(`Event:        ${params.eventName}`);
  console.log(`Tickets:      ${params.ticketCount}`);
  console.log(`Order Link:   ${confirmationUrl}`);
  console.log(`===========================================================\n`);
}

